import os
import time
import httpx
from src.config import storage_path, Config
from urllib.parse import urlparse
from pathlib import Path
from fastapi import UploadFile
import shutil
from typing import List, Tuple
from minio import Minio
from minio.error import S3Error
import io
from datetime import timedelta

# This only supports local file storage.
class FileManager:
    def __init__(self, disk: str = "app", storage_type: str = "local"):
        self.disk = disk
        self.storage_type = storage_type
        
        if self.storage_type == "local":
            self.base_dir = Path(f"{storage_path()}/{self.disk}").resolve()
            self.base_dir.mkdir(parents=True, exist_ok=True)
        else:
            try:
                # Log connection details
                print(f"Initializing MinIO client with:")
                print(f"Endpoint: {Config.MINIO_ENDPOINT}")
                print(f"Secure: {Config.MINIO_SECURE}")
                print(f"Access Key: {'*' * len(Config.MINIO_ACCESS_KEY)}")  # Hide actual key
                
                self.minio_client = Minio(
                    endpoint=Config.MINIO_ENDPOINT,
                    access_key=Config.MINIO_ACCESS_KEY,
                    secret_key=Config.MINIO_SECRET_KEY,
                    secure=Config.MINIO_SECURE
                )
                
                # Test connection by listing buckets
                try:
                    buckets = self.minio_client.list_buckets()
                    print(f"Successfully connected to MinIO. Available buckets: {[b.name for b in buckets]}")
                except Exception as bucket_error:
                    print(f"Connected to MinIO but failed to list buckets: {bucket_error}")
                
                # Ensure bucket exists
                try:
                    if not self.minio_client.bucket_exists(self.disk):
                        print(f"Bucket '{self.disk}' does not exist. Creating it...")
                        self.minio_client.make_bucket(self.disk)
                        print(f"Successfully created bucket '{self.disk}'")
                    else:
                        print(f"Bucket '{self.disk}' already exists")
                except S3Error as e:
                    print(f"MinIO bucket operation warning: {e}")
            except Exception as e:
                print(f"Error initializing MinIO client: {e}")
                if "Connection refused" in str(e):
                    print("\nPossible solutions:")
                    print("1. If MinIO is running on host machine: Use 'host.docker.internal' instead of 'localhost'")
                    print("2. If MinIO is running in Docker: Use the service name from docker-compose (e.g., 'minio')")
                    print("3. Check if MinIO is running and accessible")
                    print("4. Verify the port number is correct")
                # Fall back to local storage if MinIO initialization fails
                print("Falling back to local storage")
                self.storage_type = "local"
                self.base_dir = Path(f"{storage_path()}/{self.disk}").resolve()
                self.base_dir.mkdir(parents=True, exist_ok=True)

    def upload(self, file: UploadFile, subfolder: str = "uploads") -> str:
        """
        Uploads a file and saves it to the specified subfolder.
        Args:
            file (UploadFile): The file to upload.
            subfolder (str): The subfolder to save the uploaded file.
        Returns:
            str: The relative path to the saved file.
        """
        try:
            filename = f"{file.filename}"
            file_path = os.path.join(subfolder, filename)

            if self.storage_type == "local":
                folder_path = self.base_dir / subfolder
                folder_path.mkdir(parents=True, exist_ok=True)
                local_path = folder_path / filename

                with local_path.open("wb") as buffer:
                    shutil.copyfileobj(file.file, buffer)
            else:
                # For MinIO, we need to read the file into memory first
                file_data = file.file.read()
                file_stream = io.BytesIO(file_data)
                file_size = len(file_data)
                
                # Upload to MinIO
                self.minio_client.put_object(
                    bucket_name=self.disk,
                    object_name=file_path,
                    data=file_stream,
                    length=file_size,
                    content_type=file.content_type
                )

            return file_path
        except Exception as e:
            raise Exception(f"Error FileManager.upload: {e}")
        finally:
            file.file.close()

    def download(self, url: str, subfolder: str = "downloads") -> str:
        """
        Downloads an asset from a URL and saves it to the specified subfolder.
        Args:
            url (str): The URL of the asset to download.
            subfolder (str): The subfolder to save the downloaded asset.
        Returns:
            str: The relative path to the saved asset.
        """
        try:
            # Get the image content from the URL
            with httpx.Client() as client:
                response = client.get(url)

            if response.status_code != 200:
                raise Exception(f"Failed to download image. Status code: {response.status_code}")

            # Parse the URL to extract the filename without query parameters
            parsed_url = urlparse(url)
            base_name = os.path.basename(parsed_url.path)
            filename = f"{int(time.time())}_{base_name}"
            file_path = os.path.join(subfolder, filename)

            if self.storage_type == "local":
                folder_path = self.base_dir / subfolder
                folder_path.mkdir(parents=True, exist_ok=True)
                local_path = folder_path / filename

                with open(local_path, "wb") as f:
                    f.write(response.content)
            else:
                # Upload to MinIO
                file_stream = io.BytesIO(response.content)
                file_size = len(response.content)
                
                self.minio_client.put_object(
                    bucket_name=self.disk,
                    object_name=file_path,
                    data=file_stream,
                    length=file_size,
                    content_type=response.headers.get("content-type", "application/octet-stream")
                )

            return file_path
        except Exception as e:
            raise Exception(f"Error FileManager.download: {e}")

    def url(self, path: str) -> str | None:
        """
        Returns the URL of the file.
        Args:
            path (str): The path to the file.
        Returns:
            str: The URL of the file or None for external storage as we're using a proxy to download the file.
        """
        if self.storage_type == "local":
            return f"{Config.APP_URL}/{os.path.join('storage', self.disk, path)}"
        
        return None

    def list_files(self, subfolder: str = "uploads") -> List[Tuple[str, float]]:
        """
        Lists all files in the specified subfolder along with their creation times.
        Args:
            subfolder (str): The subfolder to list files from.
        Returns:
            List[Tuple[str, float]]: List of tuples containing (file path, creation timestamp).
        """
        try:
            if self.storage_type == "local":
                folder_path = self.base_dir / subfolder
                if not folder_path.exists():
                    return []
                
                return [(os.path.join(subfolder, file), os.path.getctime(folder_path / file)) 
                        for file in os.listdir(folder_path)]
            else:
                try:
                    # Log MinIO connection details for debugging
                    print(f"Attempting to list objects from MinIO bucket: {self.disk}")
                    print(f"Using endpoint: {Config.MINIO_ENDPOINT}")
                    print(f"Prefix: {subfolder}/")
                    
                    # Check if bucket exists
                    if not self.minio_client.bucket_exists(self.disk):
                        print(f"Bucket '{self.disk}' does not exist")
                        return []
                    
                    prefix = f"{subfolder}/"
                    objects = self.minio_client.list_objects(self.disk, prefix=prefix)
                    
                    # Convert iterator to list for debugging
                    objects_list = list(objects)
                    print(f"Found {len(objects_list)} objects in bucket")
                    
                    result = []
                    for obj in objects_list:
                        try:
                            result.append((
                                obj.object_name,
                                obj.last_modified.timestamp() if obj.last_modified else time.time()
                            ))
                        except Exception as obj_error:
                            print(f"Error processing object {obj.object_name}: {obj_error}")
                            continue
                    
                    return result
                except S3Error as s3_error:
                    print(f"MinIO S3Error: {s3_error}")
                    # Check if it's an authentication error
                    if "AccessDenied" in str(s3_error):
                        print("Authentication failed. Please check your MinIO credentials.")
                    elif "connection refused" in str(s3_error).lower():
                        print("Connection refused. Please check if MinIO server is running and accessible.")
                    return []
        except Exception as e:
            print(f"Error in list_files: {str(e)}")
            return []

    def delete(self, path: str):
        """
        Deletes a file.
        Args:
            path (str): The path to the file to delete.
        """
        try:
            if self.storage_type == "local":
                file_path = Path(os.path.join("storage", self.disk, path))
                if file_path.exists() and file_path.is_file():
                    file_path.unlink()
            else:
                self.minio_client.remove_object(self.disk, path)
        except Exception as e:
            raise Exception(f"Error deleting file: {e}")

    def test_connection(self):
        """
        Test the MinIO connection and print diagnostic information.
        """
        if self.storage_type != "local":
            try:
                print("Testing MinIO connection...")
                print(f"Endpoint: {Config.MINIO_ENDPOINT}")
                print(f"Secure: {Config.MINIO_SECURE}")
                
                # List all buckets
                buckets = self.minio_client.list_buckets()
                print("Available buckets:")
                for bucket in buckets:
                    print(f"- {bucket.name}")
                    
                # Test specific bucket
                if self.minio_client.bucket_exists(self.disk):
                    print(f"\nBucket '{self.disk}' exists")
                    # List some objects
                    objects = self.minio_client.list_objects(self.disk, prefix="", recursive=True)
                    print(f"Objects in bucket '{self.disk}':")
                    for obj in objects:
                        print(f"- {obj.object_name}")
                else:
                    print(f"\nBucket '{self.disk}' does not exist")
                    
            except Exception as e:
                print(f"Connection test failed: {str(e)}")
        else:
            print("Storage type is set to local, not testing MinIO connection")

    def get_image_bytes(self, path: str) -> tuple[bytes, str]:
        """
        Fetches an image from local storage or MinIO and returns its bytes and content type.
        Args:
            path (str): The object path (e.g., 'file/sft/assets/images/T3/T3_Sejarah_SMK/page_64.png')
        Returns:
            (bytes, str): Tuple of (image bytes, content type)
        """
        try:
            # Guess content type from extension
            if path.lower().endswith(".png"):
                media_type = "image/png"
            elif path.lower().endswith(".jpg") or path.lower().endswith(".jpeg"):
                media_type = "image/jpeg"
            elif path.lower().endswith(".gif"):
                media_type = "image/gif"
            else:
                media_type = "application/octet-stream"

            if self.storage_type == "local":
                file_path = self.base_dir / path
                if not file_path.exists() or not file_path.is_file():
                    raise FileNotFoundError(f"Local file not found: {file_path}")
                with open(file_path, "rb") as f:
                    content = f.read()
                return content, media_type
            else:
                data = self.minio_client.get_object(self.disk, path)
                content = data.read()
                return content, media_type
        except Exception as e:
            raise Exception(f"Error fetching image: {e}")