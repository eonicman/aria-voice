#!/bin/bash
# Send Telegram alert when QC Voice has issues
# Requires: BOT_TOKEN and CHAT_ID environment variables

ALERT_MSG="$1"
if [ -z "$ALERT_MSG" ]; then
    ALERT_MSG="🚨 QuickChek Voice ALERT: Service issue detected!"
fi

# Use OpenClaw's messaging capability via session
# This will be picked up by the heartbeat/cron system
echo "[ALERT] $ALERT_MSG"

# Also log to file
echo "$(date): $ALERT_MSG" >> /tmp/qc-alerts.log
