"""
Wires scrape_upbocw.run_once() into a weekly schedule using APScheduler.

Run as a standalone long-lived process (separate from the FastAPI server):
    python -m scraper.cron
"""
from apscheduler.schedulers.blocking import BlockingScheduler
from .scrape_upbocw import run_once

def run_weekly():
    scheduler = BlockingScheduler()
    # Every Monday 3 AM server time
    scheduler.add_job(run_once, "cron", day_of_week="mon", hour=3, minute=0)
    print("[cron] Scheduler started. Weekly scheme scrape: Monday 03:00.")
    scheduler.start()

if __name__ == "__main__":
    run_weekly()
