#!/bin/sh
# Static build for hosts without a server: rules-only, the AI route is left out.
set -e
mkdir -p /tmp/briefready-aside
mv app/api /tmp/briefready-aside/api
trap "mv /tmp/briefready-aside/api app/api" EXIT
STATIC_EXPORT=1 npx next build
