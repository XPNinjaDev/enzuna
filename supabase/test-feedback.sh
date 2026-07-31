#!/usr/bin/env bash
set -euo pipefail

# Manual smoke tests for the send-feedback edge function.
# Sends real email to FEEDBACK_TO_EMAIL (default enzunateam@gmail.com).

PROJECT_REF="${SUPABASE_PROJECT_REF:-lpzbeccbzcnchaxebfwt}"
ENDPOINT="https://${PROJECT_REF}.supabase.co/functions/v1/send-feedback"
DEVICE_ID="${FEEDBACK_TEST_DEVICE_ID:-00000000-0000-4000-8000-00000000c0de}"

# 1x1 PNG (same fixture as lib/feedback.test.ts)
TINY_PNG_BASE64='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

echo "== Text-only feedback =="
curl -sS -X POST "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d "{
    \"message\": \"Test feedback from supabase/test-feedback.sh — please ignore.\",
    \"deviceId\": \"${DEVICE_ID}\",
    \"appVersion\": \"1.2.1\",
    \"platform\": \"ios\"
  }"
echo

echo
echo "== Feedback with PNG attachment =="
curl -sS -X POST "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -d "{
    \"message\": \"Test feedback with attachment from supabase/test-feedback.sh — please ignore.\",
    \"deviceId\": \"${DEVICE_ID}\",
    \"appVersion\": \"1.2.1\",
    \"platform\": \"ios\",
    \"attachments\": [
      {
        \"fileName\": \"test-attachment.png\",
        \"mimeType\": \"image/png\",
        \"content\": \"${TINY_PNG_BASE64}\"
      }
    ]
  }"
echo

echo
echo "Expected: {\"ok\":true} for both requests."
echo "Attachment email footer should include: Attachments: 1"
echo "Gmail should show test-attachment.png attached."
