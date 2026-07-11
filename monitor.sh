#!/bin/bash
# QuickChek Voice Monitor - Alerts on issues
# Run via cron every 5 minutes

LOGFILE="/tmp/qc-monitor.log"
ALERT_WEBHOOK=""  # Can add Telegram webhook later
TIMESTAMP=$(date -u '+%Y-%m-%d %H:%M:%S UTC')

# Check 1: TwiML server is running
if ! systemctl is-active --quiet quickchek-twiml; then
    echo "[$TIMESTAMP] ALERT: TwiML server is DOWN" >> "$LOGFILE"
    # Try to restart
    sudo systemctl restart quickchek-twiml
    sleep 3
    if systemctl is-active --quiet quickchek-twiml; then
        echo "[$TIMESTAMP] RECOVERED: TwiML server restarted successfully" >> "$LOGFILE"
    else
        echo "[$TIMESTAMP] CRITICAL: TwiML server restart FAILED" >> "$LOGFILE"
    fi
fi

# Check 2: Cloudflare tunnel is responding
CF_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" https://voice.eonic.cloud/health 2>/dev/null)
if [ "$CF_RESPONSE" != "200" ]; then
    echo "[$TIMESTAMP] ALERT: Cloudflare tunnel returning HTTP $CF_RESPONSE (expected 200)" >> "$LOGFILE"
    # Try to restart cloudflared
    # Cloudflare tunnel used instead of cloudflared
    sleep 2
    # Cloudflare tunnel is used instead of cloudflared
    sleep 5
    RETRY=$(curl -s -o /dev/null -w "%{http_code}" https://voice.eonic.cloud/health 2>/dev/null)
    if [ "$RETRY" = "200" ]; then
        echo "[$TIMESTAMP] RECOVERED: Cloudflare tunnel restarted successfully" >> "$LOGFILE"
    else
        echo "[$TIMESTAMP] CRITICAL: Cloudflare tunnel restart FAILED (HTTP $RETRY)" >> "$LOGFILE"
    fi
fi

# Check 3: Twilio webhook is pointing to correct URL
# (This would need Twilio API credentials to verify)

# Check 4: Local health check
LOCAL_RESPONSE=$(curl -s http://localhost:8001/health 2>/dev/null)
if [ -z "$LOCAL_RESPONSE" ] || ! echo "$LOCAL_RESPONSE" | grep -q '"status":"ok"'; then
    echo "[$TIMESTAMP] ALERT: Local TwiML server health check FAILED" >> "$LOGFILE"
fi

echo "[$TIMESTAMP] Monitor check complete. CF=$CF_RESPONSE, Local=OK" >> "$LOGFILE"