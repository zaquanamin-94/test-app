# import boto3
# from botocore.exceptions import ClientError
from deltalake.writer import write_deltalake
from deltalake import DeltaTable
import pandas as pd
import io
from typing import Optional
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import time

minio_config = {
    "aws_access_key_id": 'minioadmin',
    "aws_secret_access_key": 'minioadmin',
    "endpoint_url": "http://localhost:9000",
    "region_name": "us-east-1"
    }

def hist():
    delta_table_path=f"s3://deltalake/data/sft/visual2"

    table=DeltaTable(
        delta_table_path,
        storage_options={
                                "AWS_ACCESS_KEY_ID": "minioadmin",
                                "AWS_SECRET_ACCESS_KEY": "minioadmin",
                                "AWS_REGION": "us-east-1",
                                "AWS_ENDPOINT_URL": "http://localhost:9000",
                                "AWS_ALLOW_HTTP": "true"
                        }    
    )

    history = table.history()
    print(history)

def read_delta():
    start_time = time.time()
    delta_table_path=f"s3://deltalake/data/sft/visual2"

    table=DeltaTable(
        delta_table_path,
        storage_options={
                                "AWS_ACCESS_KEY_ID": "minioadmin",
                                "AWS_SECRET_ACCESS_KEY": "minioadmin",
                                "AWS_REGION": "us-east-1",
                                "AWS_ENDPOINT_URL": "http://localhost:9000",
                                "AWS_ALLOW_HTTP": "true"
                        }
    )

    df = table.to_pandas()

    # df = df[['assignee','dot_assignee','internal_uuid','updated_at']]
    # df = df[df['internal_uuid'].isin( ['023baa5a-86af-4a40-841b-69ba4c012879'] )]

    end_time = time.time()
    print(df)
        #   .drop_duplicates(subset=['assignee', 'dot_assignee'], keep='first'))
    duration = end_time - start_time
    num_rows = len(df)

    print(f"Read {num_rows} rows in {duration:.2f} seconds")
    print(f"Speed: {num_rows / duration:.2f} rows/sec")

def overwrite_delta():
    delta_table_path=f"s3://deltalake/data/sft/visual2"

    table=DeltaTable(
        delta_table_path,
        storage_options={
                                "AWS_ACCESS_KEY_ID": "minioadmin",
                                "AWS_SECRET_ACCESS_KEY": "minioadmin",
                                "AWS_REGION": "us-east-1",
                                "AWS_ENDPOINT_URL": "http://localhost:9000",
                                "AWS_ALLOW_HTTP": "true"
                        }
    )

    df = table.to_pandas()

    write_deltalake( 
        table_or_uri=delta_table_path,
        data=df,
        mode="overwrite",
        schema_mode="merge",
        storage_options={
                                "AWS_ACCESS_KEY_ID": "minioadmin",
                                "AWS_SECRET_ACCESS_KEY": "minioadmin",
                                "AWS_REGION": "us-east-1",
                                "AWS_ENDPOINT_URL": "http://localhost:9000",
                                "AWS_ALLOW_HTTP": "true"
                        }
    )

# read_delta()
hist()
# overwrite_delta()