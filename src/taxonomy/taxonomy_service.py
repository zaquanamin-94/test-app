import json
from src.utils.file import FileManager
from sqlmodel import Session, select
from fastapi import UploadFile, HTTPException
from typing import List, Dict, Optional
from uuid import UUID
import csv
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from src.taxonomy.taxonomy_schema import TaxonomyCombination, TaxonomyCreate, TaxonomyUpdate, TaxonomyCategoryCreate
from src.taxonomy.taxonomy_model import Taxonomy, TaxonomyCategory
from src.config import Config

PARENT_STORAGE_FOLDER = "taxonomy"

class TaxonomyService:
    def __init__(self, session: Session):
        self.session = session
        self.file_manager = FileManager(disk="app", storage_type=Config.FILE_STORAGE_TYPE)


    ### Taxonomies ###

    def get_taxonomies(self) -> List[Taxonomy]:
        """
        Get all taxonomies from the database, ordered by created_by in descending order.
        Returns:
            List[Taxonomy]: List of taxonomies ordered by created_by DESC
        """
        return self.session.exec(select(Taxonomy).order_by(Taxonomy.created_by.desc())).all()
    
    def get_taxonomy(self, id: UUID) -> Optional[Taxonomy]:
        """
        Get a taxonomy from the database by its UUID.
        Args:
            id (UUID): The UUID of the taxonomy to retrieve
        Returns:
            Optional[Taxonomy]: The taxonomy if found, None otherwise
        """
        return self.session.exec(select(Taxonomy).where(Taxonomy.id == id)).first()
    
    def create_taxonomy(self, taxonomy: TaxonomyCreate) -> Taxonomy:
        """
        Create a taxonomy in the database.
        Args:
            taxonomy (TaxonomyCreate): The taxonomy data to create
        Returns:
            Taxonomy: The created taxonomy
        """
        try:
            now = datetime.now(ZoneInfo("Asia/Singapore"))
            db_taxonomy = Taxonomy(
                name=taxonomy.name,
                description=taxonomy.description,
                modality=taxonomy.modality,
                created_by=taxonomy.created_by,
                created_at=now,
                updated_by=taxonomy.created_by,
                updated_at=now
            )
            self.session.add(db_taxonomy)
            self.session.commit()
            self.session.refresh(db_taxonomy)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error creating taxonomy: {e}")
        return db_taxonomy
    
    def update_taxonomy(self, id: UUID, taxonomy_update: TaxonomyUpdate) -> Taxonomy:
        """
        Update a taxonomy in the database.
        Args:
            id (UUID): The ID of the taxonomy to update
            taxonomy_update (TaxonomyUpdate): The updated taxonomy data
        Returns:
            Taxonomy: The updated taxonomy
        """
        try:
            taxonomy_data = self.session.exec(select(Taxonomy).where(Taxonomy.id == id)).first()
            if not taxonomy_data:
                raise HTTPException(status_code=404, detail="Taxonomy not found")
            
            # Only update fields that are provided in the update
            if taxonomy_update.name is not None:
                taxonomy_data.name = taxonomy_update.name
            if taxonomy_update.description is not None:
                taxonomy_data.description = taxonomy_update.description
            if taxonomy_update.modality is not None:
                taxonomy_data.modality = taxonomy_update.modality
            
            taxonomy_data.updated_at = datetime.now(ZoneInfo("Asia/Singapore"))
            taxonomy_data.updated_by = taxonomy_update.updated_by
            
            self.session.add(taxonomy_data)
            self.session.commit()
            self.session.refresh(taxonomy_data)
            return taxonomy_data
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error updating taxonomy: {e}")
        
    def delete_taxonomy(self, id: UUID) -> Taxonomy:
        """
        Delete a taxonomy and all its associated categories from the database.
        Args:
            id (UUID): The ID of the taxonomy to delete
        Returns:
            Taxonomy: The deleted taxonomy
        """
        try:
            taxonomy_data = self.session.exec(select(Taxonomy).where(Taxonomy.id == id)).first()
            if not taxonomy_data:
                raise HTTPException(status_code=404, detail="Taxonomy not found")
            
            # Store the taxonomy data before deletion
            deleted_taxonomy = taxonomy_data
            
            # Delete all associated categories first
            categories = self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.taxonomy_id == id)).all()
            for category in categories:
                self.session.delete(category)
            
            # Then delete the taxonomy
            self.session.delete(taxonomy_data)
            self.session.commit()
            
            return deleted_taxonomy
        except Exception as e:
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Error deleting taxonomy: {e}")


    ### Taxonomy Categories ###

    def create_category(self, taxonomy_id: UUID, category: TaxonomyCategoryCreate) -> TaxonomyCategory:
        """
        Create a category for a taxonomy.
        Args:
            taxonomy_id (UUID): The ID of the taxonomy to create a category for
            category (TaxonomyCategory): The category to create
        Returns:
            TaxonomyCategory: The created category
        """
        try:
            now = datetime.now(ZoneInfo("Asia/Singapore"))
            db_category = TaxonomyCategory(
                taxonomy_id=taxonomy_id,
                parent_id=category.parent_id,
                name=category.name,
                description=category.description,
                prompt=category.prompt,
                weightage=category.weightage,
                created_by=category.created_by,
                created_at=now,
                updated_by=category.created_by,
                updated_at=now
            )
            self.session.add(db_category)
            self.session.commit()
            self.session.refresh(db_category)
            return db_category
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error creating category: {e}")

    def get_categories(self, id: UUID) -> List[TaxonomyCategory]:
        """
        Get all categories for a taxonomy.
        Args:
            id (UUID): The ID of the taxonomy to get categories for
        Returns:
            List[TaxonomyCategory]: List of categories for the taxonomy
        """
        return self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.taxonomy_id == id)).all()

    def update_category(self, id: UUID, category: TaxonomyCategory) -> TaxonomyCategory:
        """
        Update a taxonomy category.
        Args:
            id (UUID): The ID of the category to update
            category (TaxonomyCategory): The updated category data
        Returns:
            TaxonomyCategory: The updated category
        """
        try:
            category_data = self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.id == id)).first()
            if not category_data:
                raise HTTPException(status_code=404, detail="Category not found")
            
            # Update fields
            category_data.name = category.name
            category_data.description = category.description
            category_data.prompt = category.prompt
            category_data.weightage = category.weightage
            category_data.updated_at = datetime.now(ZoneInfo("Asia/Singapore"))
            category_data.updated_by = category.updated_by
            
            self.session.add(category_data)
            self.session.commit()
            self.session.refresh(category_data)
            return category_data
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error updating category: {e}")

    def delete_category(self, id: UUID) -> TaxonomyCategory:
        """
        Delete a taxonomy category and all its child categories recursively.
        Args:
            id (UUID): The ID of the category to delete
        Returns:
            TaxonomyCategory: The deleted category
        """
        try:
            category_data = self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.id == id)).first()
            if not category_data:
                raise HTTPException(status_code=404, detail="Category not found")
            
            # Store the category data before deletion
            deleted_category = category_data
            
            # Find and delete all child categories recursively
            child_categories = self.session.exec(
                select(TaxonomyCategory).where(TaxonomyCategory.parent_id == id)
            ).all()
            
            for child in child_categories:
                self.delete_category(child.id)  # Recursive call to delete children
            
            # Now delete the parent category
            self.session.delete(category_data)
            self.session.commit()
            
            return deleted_category
        except Exception as e:
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Error deleting category: {e}")

    def bulk_delete_categories(self, category_ids: List[UUID]) -> List[TaxonomyCategory]:
        """
        Delete multiple taxonomy categories and their children in bulk.
        Args:
            category_ids (List[UUID]): List of category IDs to delete
        Returns:
            List[TaxonomyCategory]: List of deleted categories
        """
        try:
            deleted_categories = []
            
            # First collect all categories to be deleted
            for category_id in category_ids:
                category = self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.id == category_id)).first()
                if category:
                    deleted_categories.append(category)
                    
                    # Get all child categories recursively
                    child_categories = self.session.exec(
                        select(TaxonomyCategory).where(TaxonomyCategory.parent_id == category_id)
                    ).all()
                    
                    for child in child_categories:
                        # Recursively get all descendants
                        deleted_categories.extend(self._get_all_descendants(child.id))
            
            # Now delete all collected categories in bulk
            for category in deleted_categories:
                self.session.delete(category)
            
            self.session.commit()
            return deleted_categories
        except Exception as e:
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Error bulk deleting categories: {e}")
    
    def _get_all_descendants(self, category_id: UUID) -> List[TaxonomyCategory]:
        """
        Helper method to get all descendant categories of a given category.
        Args:
            category_id (UUID): The ID of the parent category
        Returns:
            List[TaxonomyCategory]: List of all descendant categories
        """
        descendants = []
        category = self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.id == category_id)).first()
        if category:
            descendants.append(category)
            child_categories = self.session.exec(
                select(TaxonomyCategory).where(TaxonomyCategory.parent_id == category_id)
            ).all()
            for child in child_categories:
                descendants.extend(self._get_all_descendants(child.id))
        return descendants

    def get_category(self, id: UUID) -> Optional[TaxonomyCategory]:
        """
        Get a category by its ID.
        Args:
            id (UUID): The ID of the category to retrieve
        Returns:
            Optional[TaxonomyCategory]: The category if found, None otherwise
        """
        return self.session.exec(select(TaxonomyCategory).where(TaxonomyCategory.id == id)).first()

    async def upload_categories(self, taxonomy_id: UUID, file: UploadFile) -> bool:
        """
        Upload a category file for a taxonomy.
        Args:
            taxonomy_id (UUID): The ID of the taxonomy to upload categories for
            file (UploadFile): The file to upload
        Returns:
            True if successful, False otherwise
        """
        try:
            # check if taxonomy exists
            taxonomy = self.session.exec(select(Taxonomy).where(Taxonomy.id == taxonomy_id)).first()
            if not taxonomy:
                raise HTTPException(status_code=404, detail="Taxonomy not found")

            # Read the file content
            file_content = await file.read()
            
            # Parse the CSV content
            csv_reader = csv.DictReader(file_content.decode('utf-8').splitlines())
            
            # Create a dictionary to store categories by their names for parent lookup
            category_map = {}
            categories_to_create = []
            
            # First pass: Create all categories without parent IDs
            for row in csv_reader:
                parent_name = row.get('parent_category', '').strip()
                category_name = row.get('category', '').strip()
                
                if not category_name:  # Skip empty rows
                    continue
                    
                now = datetime.now(ZoneInfo("Asia/Singapore"))
                category = TaxonomyCategory(
                    taxonomy_id=taxonomy.id,
                    parent_id=None,  # Will be set in second pass for categories with parents
                    name=category_name,
                    description=row.get('description'),
                    prompt=row.get('prompt'),
                    weightage=float(row.get('weightage')) if row.get('weightage') else None,
                    created_at=now,
                    updated_at=now,
                    created_by=taxonomy.created_by,
                    updated_by=taxonomy.created_by
                )
                
                categories_to_create.append((category, parent_name))
                
            # Process categories in order - first those without parents
            created_categories = []
            remaining_categories = categories_to_create.copy()
            
            while remaining_categories:
                categories_created_this_round = []
                still_remaining = []
                
                for category, parent_name in remaining_categories:
                    if not parent_name:  # No parent - can be created immediately
                        self.session.add(category)
                        self.session.flush()  # Flush to get the ID
                        category_map[category.name] = category
                        categories_created_this_round.append(category)
                    elif parent_name in category_map:  # Parent exists
                        category.parent_id = category_map[parent_name].id
                        self.session.add(category)
                        self.session.flush()
                        category_map[category.name] = category
                        categories_created_this_round.append(category)
                    else:  # Parent doesn't exist yet
                        still_remaining.append((category, parent_name))
                
                if not categories_created_this_round:  # No progress made in this round
                    raise ValueError("Circular dependency or missing parent categories detected")
                
                created_categories.extend(categories_created_this_round)
                remaining_categories = still_remaining
            
            self.session.commit()
            return True
            
        except Exception as e:
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Error uploading categories: {e}")

    ### Taxonomy Combinations ###

    def get_combinations(self, type: Optional[str] = None) -> List[TaxonomyCombination]:
        """
        Get a list of all combination files. If no combinations exist, returns an empty list.
        The list is sorted by uploadedAt in descending order (most recent first).
        Args:
            type (Optional[str]): Filter combinations by type ('uploaded' or 'generated')
        Returns:
            List[TaxonomyCombination]: List of combination files, or empty list if none found
        """
        try:
            data = []
            
            try:
                if type is None or type == "uploaded":
                    uploaded_files = self.file_manager.list_files(subfolder=f"{PARENT_STORAGE_FOLDER}/combinations/uploaded")
                    # Handle uploaded combinations
                    for filepath, timestamp in uploaded_files:
                        filename = filepath.split('/')[-1]
                        download_url = self.file_manager.url(filepath)
                        if (download_url is None):
                            download_url = f"{Config.API_URL}/taxonomies/combinations/download/uploaded/{filename}"
                        try:
                            data.append(TaxonomyCombination(
                                filename=filename,
                                filepath=filepath,
                                download_url=download_url,
                                uploaded_at=datetime.fromtimestamp(timestamp).isoformat(),
                                type="uploaded"
                            ))
                        except Exception as e:
                            print(f"Error processing uploaded file {filename}: {e}")
                            continue
            except Exception as e:
                print(f"Error listing uploaded files: {e}")

            try:
                if type is None or type == "generated":
                    generated_files = self.file_manager.list_files(subfolder=f"{PARENT_STORAGE_FOLDER}/combinations/generated")
                    for filepath, timestamp in generated_files:
                        filename = filepath.split('/')[-1]
                        download_url = self.file_manager.url(filepath)
                        if (download_url is None):
                            download_url = f"{Config.API_URL}/taxonomies/combinations/download/generated/{filename}"
                        try:
                            data.append(TaxonomyCombination(
                                filename=filename,
                                filepath=filepath,
                                download_url=download_url,
                                uploaded_at=datetime.fromtimestamp(timestamp).isoformat(),
                                type="generated"
                            ))
                        except Exception as e:
                            print(f"Error processing generated file {filename}: {e}")
                            continue
            except Exception as e:
                print(f"Error listing generated files: {e}")

            # Sort the list by uploadedAt in descending order
            data.sort(key=lambda x: x.uploaded_at, reverse=True)
            return data
        except Exception as e:
            print(f"Error in get_combinations: {e}")
            return []

    def upload_combinations(self, file: UploadFile) -> TaxonomyCombination:
        """
        Upload a taxonomy combinations file to storage.
        Args:
            file (UploadFile): The file to upload
        Returns:
            str: The download URL to the saved file
        """
        file_path = self.file_manager.upload(file, subfolder=f"{PARENT_STORAGE_FOLDER}/combinations/uploaded")
        filename = file_path.split('/')[-1]
        download_url = self.file_manager.url(file_path)
        if (download_url is None):
            download_url = f"{Config.API_URL}/taxonomies/combinations/download/uploaded/{filename}"
        return TaxonomyCombination(
            filename=filename,
            filepath=file_path,
            download_url=download_url,
            uploaded_at=datetime.now(ZoneInfo("Asia/Singapore")).isoformat(),
            type="uploaded"
        )
    
    def _write_combinations_to_csv(self, combinations: List[Dict], subfolder: str, filename: str) -> str:
        """
        Write combinations to a CSV file.
        Args:
            combinations (List[Dict]): List of combinations to write
            subfolder (str): The subfolder to save the file in
            filename (str): The name of the file to create
        Returns:
            str: The relative path to the saved file
        """
        if not combinations:
            return ""

        # Create CSV content in memory
        import io
        csv_buffer = io.StringIO()
        writer = csv.DictWriter(csv_buffer, fieldnames=combinations[0].keys())
        writer.writeheader()
        writer.writerows(combinations)
        csv_content = csv_buffer.getvalue()
        csv_buffer.close()

        file_path = f"{subfolder}/{filename}"

        if self.file_manager.storage_type == "local":
            # For local storage, write to file system
            folder_path = Path(self.file_manager.base_dir) / subfolder
            folder_path.mkdir(parents=True, exist_ok=True)
            file_path_full = folder_path / filename
            
            with open(file_path_full, 'w', newline='') as f:
                f.write(csv_content)
        else:
            # For MinIO storage, upload the CSV content
            csv_bytes = csv_content.encode('utf-8')
            csv_buffer = io.BytesIO(csv_bytes)
            
            self.file_manager.minio_client.put_object(
                bucket_name=self.file_manager.disk,
                object_name=file_path,
                data=csv_buffer,
                length=len(csv_bytes),
                content_type='text/csv'
            )
            
        return file_path
    
    def _get_leaf_categories(self, categories: List[dict]) -> List[dict]:
        """
        Get all leaf categories (categories without children).
        Args:
            categories (List[dict]): List of all categories for a taxonomy
        Returns:
            List[dict]: List of leaf categories
        """
        # Create a set of all parent IDs
        parent_ids = {cat['parentId'] for cat in categories if cat['parentId'] is not None}
        
        # Create a mapping of category IDs to their names
        category_names = {cat['id']: cat['name'] for cat in categories}
        
        # Get leaf categories and add parent name if they have a parent
        leaf_categories = []
        for cat in categories:
            if cat['id'] not in parent_ids:  # This is a leaf category
                category = cat.copy()
                if category['parentId'] and category['parentId'] in category_names:
                    category['parent_name'] = category_names[category['parentId']]
                else:
                    category['parent_name'] = None
                category['excluded'] = False  # Add excluded flag, default to False
                leaf_categories.append(category)
                
        return leaf_categories

    def generate_combinations(self, taxonomy_ids: List[str], excluded_categories: Optional[Dict[str, List[str]]] = None) -> TaxonomyCombination:
        """
        Generate combinations of taxonomies.
        Args:
            taxonomy_ids (List[str]): The list of taxonomy IDs to combine
            excluded_categories (Optional[Dict[str, List[str]]]): Dictionary mapping taxonomy IDs to lists of excluded category IDs
        Returns:
            TaxonomyCombination: The generated combinations file information
        """
        # Get taxonomies and their categories from database
        taxonomy_categories = {}
        taxonomy_names = {}
        excluded_categories = excluded_categories or {}

        for taxonomy_id in taxonomy_ids:
            # Convert string ID to UUID
            try:
                uuid_id = UUID(taxonomy_id)
            except ValueError:
                continue

            # Get taxonomy from database
            taxonomy = self.get_taxonomy(uuid_id)
            if not taxonomy:
                continue
                
            taxonomy_names[taxonomy_id] = taxonomy.name.lower().replace(' ', '_')
            
            # Get categories for this taxonomy from database
            all_categories = self.get_categories(uuid_id)
            if all_categories:
                # Convert SQLModel objects to dictionaries for consistent processing
                categories_dict = [
                    {
                        'id': str(cat.id),
                        'taxonomyId': str(cat.taxonomy_id),
                        'parentId': str(cat.parent_id) if cat.parent_id else None,
                        'name': cat.name,
                        'description': cat.description,
                        'prompt': cat.prompt,
                        'weightage': cat.weightage,
                        'createdBy': cat.created_by,
                        'createdAt': cat.created_at,
                        'updatedBy': cat.updated_by,
                        'updatedAt': cat.updated_at
                    }
                    for cat in all_categories
                ]
                # Only use leaf categories (categories without children)
                leaf_categories = self._get_leaf_categories(categories_dict)
                
                # Filter out excluded categories
                if taxonomy_id in excluded_categories:
                    leaf_categories = [
                        cat for cat in leaf_categories 
                        if str(cat['id']) not in excluded_categories[taxonomy_id]
                    ]
                
                if leaf_categories:  # Only add if we found leaf categories
                    taxonomy_categories[taxonomy_id] = leaf_categories
                
        if not taxonomy_categories:
            return ""
            
        # Generate combinations
        combinations = [{}]
        excluded_fields = {'id', 'taxonomyId', 'parentId', 'updatedBy', 'updatedAt', 'createdBy', 'createdAt'}
        
        for taxonomy_id in taxonomy_ids:
            if taxonomy_id not in taxonomy_categories:
                continue
                
            tax_name = taxonomy_names[taxonomy_id]
            new_combinations = []
            for combo in combinations:
                for category in taxonomy_categories[taxonomy_id]:
                    new_combo = combo.copy()
                    # First add the parent name
                    new_combo[f"{tax_name}_parent"] = category.get('parent_name')
                    # Then add all other fields except excluded ones
                    for field, value in category.items():
                        if field not in excluded_fields and field != 'parent_name':
                            new_combo[f"{tax_name}_{field}"] = value
                    new_combinations.append(new_combo)
            combinations = new_combinations
            
        # Write combinations to CSV
        # Generate filename with the taxonomy names and datetime
        taxonomy_names = {v: k for k, v in taxonomy_names.items()}
        delimited_taxonomy_names = "-".join(taxonomy_names.keys())
        current_time = datetime.now(ZoneInfo("Asia/Singapore")).strftime('%Y-%m-%dT%H:%M:%S')
        filename = f"taxonomy-combinations-{delimited_taxonomy_names}-{current_time}.csv"
        file_path = self._write_combinations_to_csv(combinations, f"{PARENT_STORAGE_FOLDER}/combinations/generated", filename)
        download_url = self.file_manager.url(file_path)
        if (download_url is None):
            download_url = f"{Config.API_URL}/taxonomies/combinations/download/generated/{filename}"          

        return TaxonomyCombination(
            filename=filename,
            filepath=file_path,
            download_url=download_url,
            uploaded_at=datetime.now(ZoneInfo("Asia/Singapore")).isoformat(),
            type="generated"
        )
    
    def delete_combination(self, filename: str, type: str):
        """
        Delete a combination file.
        Args:
            filename (str): The filename of the combination to delete
            type (str): The type of combination to delete
        """
        file_path = f"{PARENT_STORAGE_FOLDER}/combinations/{type}/{filename}"
        self.file_manager.delete(file_path)

    def get_file_data(self, file_path: str) -> bytes:
        """
        Get file data from MinIO storage.
        Args:
            file_path (str): The path to the file in MinIO
        Returns:
            bytes: The file data
        """
        try:
            # Get the data from MinIO
            data = self.file_manager.minio_client.get_object(
                bucket_name=self.file_manager.disk,
                object_name=f"{PARENT_STORAGE_FOLDER}/{file_path}"
            )
            try:
                # Read all the data
                return data.read()
            finally:
                data.close()
        except Exception as e:
            raise Exception(f"Error reading file from MinIO: {e}")

    def download_combination(self, filename: str) -> str:
        """
        Download a combination file.
        Args:
            filename (str): The filename of the combination to download
        Returns:
            str: The URL to the downloaded file
        """
        return self.file_manager.url(filename)
