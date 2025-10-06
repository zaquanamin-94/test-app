#!/usr/bin/env python3
"""
Database backup CLI tool for DOT

This tool creates MySQL database backups using mysqldump. It can be used locally
or in CI/CD pipelines.

Usage:
    python -m cli.db_backup [OPTIONS]

Examples:
    # Basic backup to /tmp
    python -m cli.db_backup

    # Backup to specific path
    python -m cli.db_backup --output /app/storage/backups/backup.sql

    # Backup with custom filename
    python -m cli.db_backup --output /tmp/my_backup_$(date +%Y%m%d).sql

    # Show what would be backed up (dry run)
    python -m cli.db_backup --dry-run
"""

import os
import sys
import subprocess
import argparse
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

# Add the src directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from src.config import Config

# Set up direct logger for CLI tool (bypass the app's logging config)
import logging
logger = logging.getLogger('db_backup')
logger.setLevel(logging.INFO)

# Only add handler if not already present
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setLevel(logging.INFO)
    formatter = logging.Formatter('%(message)s')
    handler.setFormatter(formatter)
    logger.addHandler(handler)

def parse_database_url(database_url: str) -> dict:
    """Parse DATABASE_URL into connection components."""
    try:
        parsed = urlparse(database_url)
        return {
            'host': parsed.hostname,
            'port': parsed.port or 3306,
            'username': parsed.username,
            'password': parsed.password,
            'database': parsed.path.lstrip('/')
        }
    except Exception as e:
        logger.error(f"Failed to parse DATABASE_URL: {e}")
        raise


def generate_backup_filename() -> str:
    """Generate a timestamped backup filename."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    return f"backup_{timestamp}.sql"


def ensure_directory_exists(filepath: str) -> None:
    """Ensure the directory for the given filepath exists."""
    directory = os.path.dirname(filepath)
    if directory:
        Path(directory).mkdir(parents=True, exist_ok=True)
        logger.info(f"📁 Ensured directory exists: {directory}")


def check_mysqldump_available() -> bool:
    """Check if mysqldump is available in the system."""
    try:
        subprocess.run(['mysqldump', '--version'],
                      capture_output=True, check=True)
        return True
    except (subprocess.CalledProcessError, FileNotFoundError):
        return False


def install_mysql_client() -> bool:
    """Attempt to install mysql-client if not available."""
    logger.info("🔧 mysql-client not found, attempting to install...")
    try:
        # Try to install mysql-client
        subprocess.run([
            'apt-get', 'update', '-qq'
        ], check=True, capture_output=True)

        subprocess.run([
            'apt-get', 'install', '-y', '-qq', 'mysql-client'
        ], check=True, capture_output=True)

        logger.info("✅ mysql-client installed successfully")
        return True
    except subprocess.CalledProcessError as e:
        logger.error(f"❌ Failed to install mysql-client: {e}")
        return False


def create_database_backup(db_config: dict, output_path: str, dry_run: bool = False) -> bool:
    """Create a database backup using mysqldump."""

    # Build mysqldump command
    cmd = [
        'mysqldump',
        f'--host={db_config["host"]}',
        f'--port={db_config["port"]}',
        f'--user={db_config["username"]}',
        f'--password={db_config["password"]}',
        '--skip-ssl-verify-server-cert',
        '--single-transaction',
        '--routines',
        '--triggers',
        '--add-drop-database',
        '--complete-insert',
        '--databases',
        db_config['database']
    ]

    if dry_run:
        logger.info("🔍 DRY RUN - Would execute the following command:")
        # Hide password in dry run output
        safe_cmd = [arg.replace(f'--password={db_config["password"]}', '--password=***') for arg in cmd]
        logger.info(f"   {' '.join(safe_cmd)} > {output_path}")
        return True

    logger.info(f"🔄 Creating database backup...")
    logger.info(f"   Database: {db_config['database']}")
    logger.info(f"   Host: {db_config['host']}:{db_config['port']}")
    logger.info(f"   Output: {output_path}")

    try:
        # Execute mysqldump and write to file
        with open(output_path, 'w') as output_file:
            result = subprocess.run(
                cmd,
                stdout=output_file,
                stderr=subprocess.PIPE,
                text=True,
                check=True
            )

        # Verify backup was created
        if os.path.exists(output_path):
            file_size = os.path.getsize(output_path)
            logger.info(f"✅ Backup created successfully: {output_path}")
            logger.info(f"📊 Backup size: {file_size:,} bytes ({file_size / 1024 / 1024:.2f} MB)")
            return True
        else:
            logger.error("❌ Backup file was not created")
            return False

    except subprocess.CalledProcessError as e:
        logger.error(f"❌ mysqldump failed: {e}")
        if e.stderr:
            logger.error(f"   Error output: {e.stderr}")
        return False
    except Exception as e:
        logger.error(f"❌ Backup failed: {e}")
        return False


def main():
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(
        description="Create database backup for DOT",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python -m cli.db_backup
  python -m cli.db_backup --output /app/storage/backups/backup.sql
  python -m cli.db_backup --output /tmp/backup_$(date +%%Y%%m%%d).sql
  python -m cli.db_backup --dry-run
        """
    )

    parser.add_argument(
        '--output', '-o',
        type=str,
        help='Output file path (default: /tmp/backup_YYYYMMDD_HHMMSS.sql)'
    )

    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Show what would be done without actually creating backup'
    )

    parser.add_argument(
        '--install-client',
        action='store_true',
        help='Attempt to install mysql-client if not available'
    )

    parser.add_argument(
        '--verbose', '-v',
        action='store_true',
        help='Enable verbose logging'
    )

    args = parser.parse_args()

    # Set logging level
    if args.verbose:
        logger.setLevel(logging.DEBUG)
        # Update handler level too
        for handler in logger.handlers:
            handler.setLevel(logging.DEBUG)

    logger.info("🗄️ DOT Database Backup Tool")
    logger.info("=" * 40)

    # Check if mysqldump is available
    if not check_mysqldump_available():
        logger.warning("⚠️ mysqldump not found")
        if args.install_client:
            if not install_mysql_client():
                logger.error("❌ Failed to install mysql-client")
                sys.exit(1)
        else:
            logger.error("❌ mysqldump is required but not available")
            logger.info("💡 Try running with --install-client to install mysql-client")
            sys.exit(1)

    # Get database configuration from environment
    try:
        database_url = os.getenv(
            "DATABASE_URL",
            f"mysql+pymysql://{os.getenv('MYSQL_USER', 'dot')}:{os.getenv('MYSQL_PASSWORD', 'dot')}@{os.getenv('MYSQL_HOST', 'db')}/{os.getenv('MYSQL_DATABASE', 'dot')}",
        )
        if not database_url:
            logger.error("❌ DATABASE_URL not configured")
            sys.exit(1)

        logger.info(f"📋 Using database configuration from environment")
        db_config = parse_database_url(database_url)
        logger.info(f"   Host: {db_config['host']}:{db_config['port']}")
        logger.info(f"   Database: {db_config['database']}")
        logger.info(f"   User: {db_config['username']}")

    except Exception as e:
        logger.error(f"❌ Failed to get database configuration: {e}")
        sys.exit(1)

    # Determine output path
    if args.output:
        output_path = args.output
    else:
        filename = generate_backup_filename()
        output_path = f"/tmp/{filename}"

    # Ensure output directory exists
    try:
        ensure_directory_exists(output_path)
    except Exception as e:
        logger.error(f"❌ Failed to create output directory: {e}")
        sys.exit(1)

    # Create backup
    success = create_database_backup(db_config, output_path, args.dry_run)

    if success:
        if not args.dry_run:
            logger.info("🎉 Database backup completed successfully!")
            logger.info(f"📁 Backup location: {output_path}")
        else:
            logger.info("✅ Dry run completed - command would execute successfully")
        sys.exit(0)
    else:
        logger.error("❌ Database backup failed")
        sys.exit(1)


if __name__ == '__main__':
    main()