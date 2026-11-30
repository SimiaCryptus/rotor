#!/usr/bin/env bash
# Build Rotor (themes + standalone & Google Drive bundles) and deploy to S3 + CloudFront.
#
# Overridable via environment (or .env):
#   BUCKET            (default: rotor.cognotik.com)
#   DISTRIBUTION_ID   (default: E1YYW2PT14G4PS)
#   GOOGLE_CLIENT_ID  (optional: enables Google Drive sign-in in dist/drive/)
#   GOOGLE_API_KEY    (optional: enables Google Picker in dist/drive/)
#   GOOGLE_APP_ID     (optional: enables Google Picker in dist/drive/)
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

BUCKET="${BUCKET:-rotor.cognotik.com}"
DISTRIBUTION_ID="${DISTRIBUTION_ID:-E1YYW2PT14G4PS}"

log() { printf '\n==> %s\n' "$*"; }
die() { echo "ERROR: $*" >&2; exit 1; }

require() {
  command -v "$1" >/dev/null 2>&1 || die "Required command not found: $1"
}

preflight() {
  require node
  require npm
  require aws
  aws sts get-caller-identity >/dev/null 2>&1 || die "AWS credentials are not configured"
}

install_deps() {
  log "Installing dependencies"
  npm install || die "npm install failed"
}

build() {
  log "Solving ThemeCAD color themes"
  npm run theme:solve >/dev/null || die "ThemeCAD solve failed"

  log "Building Rotor (standalone + Drive)"
  npm run build || die "Build failed"

  [[ -f dist/rotor.html ]] || die "Build did not produce dist/rotor.html"
  [[ -f dist/drive/index.html ]] || die "Build did not produce dist/drive/index.html"
}

deploy() {
  log "Uploading dist/ -> s3://$BUCKET/"

  # 1. Static icons (both root and drive/)
  aws s3 sync dist/ "s3://$BUCKET/" \
    --exclude "*.html" \
    --exclude "sw.js" \
    --exclude "manifest.webmanifest" \
    --exclude "error.html" \
    --cache-control "public, max-age=86400" \
    || die "Failed to upload static assets"

  # 2. HTML, service worker, and web manifest: always revalidate so new deploys show up immediately.
  aws s3 sync dist/ "s3://$BUCKET/" \
    --exclude "*" \
    --include "*.html" \
    --include "sw.js" \
    --include "manifest.webmanifest" \
    --exclude "error.html" \
    --cache-control "no-cache" \
    || die "Failed to upload HTML/PWA files"

  # 3. Serve the standalone build at the bucket root (index.html) as well as rotor.html.
  aws s3 cp dist/rotor.html "s3://$BUCKET/index.html" \
    --content-type "text/html; charset=utf-8" \
    --cache-control "no-cache" \
    || die "Failed to upload index.html"

  log "Invalidating CloudFront distribution $DISTRIBUTION_ID"
  aws cloudfront create-invalidation \
    --distribution-id "$DISTRIBUTION_ID" \
    --paths "/*" \
    --query 'Invalidation.Id' --output text \
    || die "CloudFront invalidation failed"
}

main() {
  preflight
  install_deps
  build
  deploy
  log "Deployed to https://$BUCKET/"
  echo "  standalone: https://$BUCKET/"
  echo "  drive:      https://$BUCKET/drive/"
}

main
