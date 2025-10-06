from locust import HttpUser, task, between
import urllib.parse
import json
import random
import logging

logger = logging.getLogger(__name__)

class DatasetUser(HttpUser):
    wait_time = between(1, 3)
    
    def on_start(self):
        logger.info(f"User {self.environment.runner.user_count} starting")
        self.login()
        self.batch_ids = []
        self.fetch_batch_ids()
    
    def login(self):
        logger.debug(f"User attempting login with username: admin")
        payload = {
            "grant_type": "password",
            "username": "admin",
            "password": "password",
            "scope": "",
            "client_id": "string",
            "client_secret": "string"
        }
        headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "accept": "application/json"
        }
        data = urllib.parse.urlencode(payload)
        with self.client.post(
            "/api/v1/auth/token",
            data=data,
            headers=headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                self.token = response.json().get("access_token")
                logger.info(f"User login successful, token obtained")
            else:
                logger.error(f"User login failed with status {response.status_code}: {response.text}")
                response.failure(f"Login failed: {response.text}")
                self.token = None
    
    def fetch_batch_ids(self):
        logger.debug("Fetching batch IDs")
        if not hasattr(self, "token") or not self.token:
            self.login()
        if not self.token:
            logger.warning("No token available, skipping batch ID fetch")
            return
            
        headers = {"Authorization": f"Bearer {self.token}"}
        params = {
            "page": 1,
            "page_size": 50
        }
        
        with self.client.get(
            "/api/v1/data_v2/pipeline",
            params=params,
            headers=headers,
            catch_response=True
        ) as response:
            if response.status_code == 200:
                data = response.json()
                # Extract batch IDs from the response
                if isinstance(data, dict) and "items" in data:
                    self.batch_ids = [item["id"] for item in data["items"] if "id" in item]
                    logger.info(f"Fetched {len(self.batch_ids)} batch IDs from items")
                elif isinstance(data, list):
                    self.batch_ids = [item["id"] for item in data if "id" in item]
                    logger.info(f"Fetched {len(self.batch_ids)} batch IDs from list")
                logger.debug(f"Batch IDs: {self.batch_ids[:5]}...")  # Log first 5 IDs
            else:
                logger.error(f"Fetch batch IDs failed with status {response.status_code}: {response.text}")
                response.failure(f"Fetch batch IDs failed: {response.text}")
    
    @task
    def get_dataset_batch(self):
        logger.debug("Starting get_dataset_batch task")
        if not hasattr(self, "token") or not self.token:
            self.login()
        if not self.token:
            logger.warning("No token available, skipping task")
            return
        
        # Refresh batch IDs if empty
        if not self.batch_ids:
            logger.info("Batch IDs empty, fetching...")
            self.fetch_batch_ids()
            
        if not self.batch_ids:
            logger.warning("No batch IDs available after fetch attempt")
            return
            
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Loop through different batch IDs for variety
        batch_id = random.choice(self.batch_ids)
        logger.info(f"Selected batch_id: {batch_id} for dataset request")
        
        params = {
            "page": 1,
            "page_size": 10,
            "data_type": "sft",
            "filters": "{}"
        }
        
        with self.client.get(
            f"/api/v1/data_v2/pipeline/{batch_id}",
            params=params,
            headers=headers,
            catch_response=True,
            name="/api/v1/data_v2/pipeline/{batch_id}"
        ) as response:
            if response.status_code == 200:
                logger.info(f"Successfully retrieved batch {batch_id}, response size: {len(response.text)} bytes")
            else:
                logger.error(f"Get batch {batch_id} failed with status {response.status_code}: {response.text}")
                response.failure(f"Get batch {batch_id} failed: {response.text}")
    
    @task(2)
    def get_dataset_batch_with_pagination(self):
        logger.debug("Starting get_dataset_batch_with_pagination task")
        if not hasattr(self, "token") or not self.token:
            self.login()
        if not self.token:
            logger.warning("No token available, skipping pagination task")
            return
        
        # Refresh batch IDs if empty
        if not self.batch_ids:
            logger.info("Batch IDs empty, fetching...")
            self.fetch_batch_ids()
            
        if not self.batch_ids:
            logger.warning("No batch IDs available after fetch attempt")
            return
            
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Loop through different batch IDs for variety
        batch_id = random.choice(self.batch_ids)
        
        # Test different page sizes
        for page_size in [20, 50, 100]:
            logger.info(f"Testing pagination with page_size: {page_size}")
            params = {
                "page": 1,
                "page_size": page_size,
                "data_type": "sft",
                "filters": "{}"
            }
            
            with self.client.get(
                f"/api/v1/data_v2/pipeline/{batch_id}",
                params=params,
                headers=headers,
                catch_response=True,
                name=f"/api/v1/data_v2/pipeline/{{batch_id}}?page_size={page_size}"
            ) as response:
                if response.status_code == 200:
                    logger.info(f"Successfully retrieved batch with page_size={page_size}")
                else:
                    logger.error(f"Get batch with page_size={page_size} failed with status {response.status_code}: {response.text}")
                    response.failure(f"Get batch with page_size={page_size} failed: {response.text}")
    
    @task
    def get_dataset_batch_with_filters(self):
        logger.debug("Starting get_dataset_batch_with_filters task")
        if not hasattr(self, "token") or not self.token:
            self.login()
        if not self.token:
            logger.warning("No token available, skipping filters task")
            return
        
        # Refresh batch IDs if empty
        if not self.batch_ids:
            logger.info("Batch IDs empty, fetching...")
            self.fetch_batch_ids()
            
        if not self.batch_ids:
            logger.warning("No batch IDs available after fetch attempt")
            return
            
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Loop through different batch IDs for variety
        batch_id = random.choice(self.batch_ids)
        
        # Test with different filter combinations
        filter_tests = [
            {"status": ["not_started", "in_progress", "annotation_complete", "ready_for_qa", "qa_approve"]},
            {"status": ["ready_for_qa", "qa_approve"]},
            {"search": "Kuci"},
        ]
        
        for filters in filter_tests:
            logger.info(f"Testing with filters: {filters}")
            
            params = {
                "page": 1,
                "page_size": 100,
                "data_type": "sft",
                "filters": json.dumps(filters)
            }
            
            with self.client.get(
                f"/api/v1/data_v2/pipeline/{batch_id}",
                params=params,
                headers=headers,
                catch_response=True,
                name="/api/v1/data_v2/pipeline/{batch_id}?with_filters"
            ) as response:
                if response.status_code == 200:
                    logger.info(f"Successfully retrieved batch with filters: {filters}")
                else:
                    logger.error(f"Get batch with filters failed with status {response.status_code}: {response.text}")
                    response.failure(f"Get batch with filters failed: {response.text}")
    
    @task
    def get_pipeline_run_annotator_stats(self):
        logger.debug("Starting get_pipeline_run_annotator_stats task")
        if not hasattr(self, "token") or not self.token:
            self.login()
        if not self.token:
            logger.warning("No token available, skipping annotator stats task")
            return
        
        # Refresh batch IDs if empty
        if not self.batch_ids:
            logger.info("Batch IDs empty, fetching...")
            self.fetch_batch_ids()
            
        if not self.batch_ids:
            logger.warning("No batch IDs available after fetch attempt")
            return
            
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Use fetch_batch_ids to get pipeline_run_ids
        batch_id = random.choice(self.batch_ids)
        logger.info(f"Selected batch_id: {batch_id} for annotator stats request")
        
        with self.client.get(
            f"/api/v1/data_v2/pipeline/{batch_id}/annotator-stats",
            headers=headers,
            catch_response=True,
            name="/api/v1/data_v2/pipeline/{batch_id}/annotator-stats"
        ) as response:
            if response.status_code == 200:
                logger.info(f"Successfully retrieved annotator stats for batch {batch_id}")
            else:
                logger.error(f"Get annotator stats for batch {batch_id} failed with status {response.status_code}: {response.text}")
                response.failure(f"Get annotator stats for batch {batch_id} failed: {response.text}")
    
    @task
    def get_pipeline_stats(self):
        logger.debug("Starting get_pipeline_stats task")
        if not hasattr(self, "token") or not self.token:
            self.login()
        if not self.token:
            logger.warning("No token available, skipping pipeline stats task")
            return
        
        # Refresh batch IDs if empty
        if not self.batch_ids:
            logger.info("Batch IDs empty, fetching...")
            self.fetch_batch_ids()
            
        if not self.batch_ids:
            logger.warning("No batch IDs available after fetch attempt")
            return
            
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Use fetch_batch_ids to get pipeline_run_ids
        batch_id = random.choice(self.batch_ids)
        logger.info(f"Selected batch_id: {batch_id} for pipeline stats request")
        
        # Test with and without filters
        filter_tests = [
            None,  # No filters
            {"status": ["in_progress", "annotation_complete"]},
            {"search": "test"}
        ]
        
        for filters in filter_tests:
            params = {}
            if filters:
                params["filters"] = json.dumps(filters)
                logger.info(f"Testing pipeline stats with filters: {filters}")
            else:
                logger.info("Testing pipeline stats without filters")
            
            with self.client.get(
                f"/api/v1/data_v2/pipeline/{batch_id}/stats",
                params=params,
                headers=headers,
                catch_response=True,
                name="/api/v1/data_v2/pipeline/{batch_id}/stats"
            ) as response:
                if response.status_code == 200:
                    filter_desc = "with filters" if filters else "without filters"
                    logger.info(f"Successfully retrieved pipeline stats for batch {batch_id} {filter_desc}")
                else:
                    logger.error(f"Get pipeline stats for batch {batch_id} failed with status {response.status_code}: {response.text}")
                    response.failure(f"Get pipeline stats for batch {batch_id} failed: {response.text}")