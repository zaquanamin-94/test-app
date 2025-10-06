# Locust Load Testing

This directory contains load testing scripts using [Locust](https://locust.io/) for stress testing the Data Operations Tooling API endpoints.

## Overview

Load tests are designed to simulate concurrent users accessing the API to identify performance bottlenecks and ensure the system can handle expected traffic loads.

## Available Test Files

### `test_data_v2_endpoint.py`
Tests the `/api/v1/data_v2/pipeline` endpoints with various scenarios:
- Basic dataset batch retrieval
- Pagination with different page sizes (20, 50, 100)
- Filtering by status and search terms
- Concurrent user authentication

## Running Load Tests

### Prerequisites
```bash
# Install Locust
pip install locust
```

### Basic Usage

1. **Start the application** (ensure Docker containers are running):
   ```bash
   docker compose -f docker-compose.locust.yml up -d
   ```
   
   **Note**: We use a separate `docker-compose.locust.yml` file for load testing instead of the default `docker-compose.yml`. This specialized configuration includes additional resource capacity and limits to ensure consistent test conditions and prevent resource exhaustion during high-load scenarios.

2. **Run Locust with Web UI**:
   ```bash
   locust -f tests/locust/test_data_v2_endpoint.py --host http://localhost:8000
   ```
   Then open http://localhost:8089 in your browser.

3. **Run Locust headless** (command-line only):
   ```bash
   locust -f tests/locust/test_data_v2_endpoint.py \
     --host http://localhost:8000 \
     --headless \
     --users 10 \
     --spawn-rate 2 \
     --run-time 60s
   ```

### Configuration Options

- `--users`: Number of concurrent users to simulate
- `--spawn-rate`: Users spawned per second
- `--run-time`: Duration of the test (e.g., 60s, 5m, 1h)
- `--host`: Base URL of the API server
- `--csv`: Export results to CSV files

## Test Scenarios

### DatasetUser Class
Simulates authenticated users performing various operations:

1. **Authentication**: Each user logs in with admin credentials
2. **Batch ID Fetching**: Users fetch available batch IDs for testing
3. **Tasks** (weighted by frequency):
   - `get_dataset_batch` (weight: 1): Basic batch retrieval
   - `get_dataset_batch_with_pagination` (weight: 2): Tests different page sizes
   - `get_dataset_batch_with_filters` (weight: 1): Tests filtering capabilities

### Wait Times
Users wait between 1-3 seconds between requests to simulate realistic usage patterns.

## Performance Metrics

Locust tracks the following metrics:
- **Response Times**: Min, max, average, median, and percentiles
- **Request Rate**: Requests per second
- **Failure Rate**: Percentage of failed requests
- **User Count**: Number of concurrent users over time

## Example Test Scenarios

### Light Load Test
```bash
# 5 users, 1 user/second spawn rate, 2 minutes
locust -f tests/locust/test_data_v2_endpoint.py \
  --host http://localhost:8000 \
  --headless \
  --users 5 \
  --spawn-rate 1 \
  --run-time 2m
```

### Medium Load Test
```bash
# 50 users, 5 users/second spawn rate, 5 minutes
locust -f tests/locust/test_data_v2_endpoint.py \
  --host http://localhost:8000 \
  --headless \
  --users 50 \
  --spawn-rate 5 \
  --run-time 5m
```

### Stress Test
```bash
# 200 users, 10 users/second spawn rate, 10 minutes
locust -f tests/locust/test_data_v2_endpoint.py \
  --host http://localhost:8000 \
  --headless \
  --users 200 \
  --spawn-rate 10 \
  --run-time 10m \
  --csv results
```

## Analyzing Results

### Web UI
- Real-time charts showing response times and request rates
- Statistics table with detailed metrics per endpoint
- Download results as CSV or view charts

### CSV Output
When using `--csv` flag, Locust generates:
- `results_stats.csv`: Overall statistics per endpoint
- `results_stats_history.csv`: Time-series data
- `results_failures.csv`: Details of failed requests

## Writing New Load Tests

To create a new load test:

1. Create a new Python file in this directory
2. Import required Locust classes:
   ```python
   from locust import HttpUser, task, between
   ```
3. Define a user class extending `HttpUser`
4. Implement `on_start` for setup (e.g., authentication)
5. Add `@task` decorated methods for user actions

Example structure:
```python
class MyApiUser(HttpUser):
    wait_time = between(1, 3)
    
    def on_start(self):
        # Login or setup
        pass
    
    @task
    def my_endpoint_test(self):
        self.client.get("/api/v1/my-endpoint")
```

## Best Practices

1. **Authentication**: Store tokens in instance variables for reuse
2. **Error Handling**: Use `catch_response=True` to handle non-200 responses
3. **Logging**: Use Python logging for debugging (visible with `--loglevel DEBUG`)
4. **Realistic Data**: Vary request parameters to simulate real usage
5. **Wait Times**: Use realistic wait times between requests
6. **Resource Cleanup**: Implement `on_stop` if needed for cleanup

## Troubleshooting

### Common Issues

1. **Connection Refused**: Ensure the API server is running on the specified host
2. **Authentication Failures**: Verify credentials in the test match your environment
3. **High Failure Rate**: Check server logs and consider reducing load
4. **Memory Issues**: For large tests, monitor system resources

### Debug Mode
Run with debug logging:
```bash
locust -f tests/locust/test_data_v2_endpoint.py \
  --host http://localhost:8000 \
  --loglevel DEBUG
```