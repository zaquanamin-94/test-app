from datetime import datetime, timezone, timedelta

def get_gmt8_now():
    """Get current datetime in GMT+8 timezone"""
    gmt8 = timezone(timedelta(hours=8))
    return datetime.now(gmt8)