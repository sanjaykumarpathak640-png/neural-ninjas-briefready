#!/bin/sh
# Static build for hosts without a server: rules-only, the AI route is left out.
set -e
mv app/api /tmp/briefready-api-aside
trap 'mv /tmp/briefready-api-aside app/api' EXIT
STATIC_EXPORT=1 npx next build
