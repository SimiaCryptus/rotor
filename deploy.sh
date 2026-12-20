#!/usr/bin/env bash
# Build Rotor (themes + web app bundle) and deploy to S3 + CloudFront.
#
# Overridable via environment (or .env; public Drive defaults live in .env.defaults):
#   BUCKET            (default: rotor.cognotik.com)
#   DISTRIBUTION_ID   (default: E1YYW2PT14G4PS)
#   GOOGLE_CLIENT_ID  (default from .env.defaults: enables Google Drive sign-in)
#   GOOGLE_API_KEY    (default from .env.defaults: enables Google Picker)
#   GOOGLE_APP_ID     (default from .env.defaults: enables Google Picker)
set -euo pipefail

export AWS_PAGER=""
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

DRY_RUN=0
for arg in "$@"; do
  case "$arg" in
    --no-recurse) ;; # leaf repo; accepted for uniform invocation
    --dry-run) DRY_RUN=1 ;;
    -h|--help)
      echo "Usage: ./deploy.sh [--no-recurse] [--dry-run]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

for env_file in .env.defaults .env; do
  if [[ -f "$env_file" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$env_file"
    set +a
  fi
done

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

  log "Building Rotor"
  npm run build || die "Build failed"

  [[ -f dist/index.html ]] || die "Build did not produce dist/index.html"
  [[ -f dist/rotor.mjs ]] || die "Build did not produce dist/rotor.mjs"
  [[ -f dist/lib/rotor.js ]] || die "Build did not produce dist/lib/rotor.js"
  [[ -f dist/lib/rotor.umd.js ]] || die "Build did not produce dist/lib/rotor.umd.js"
}

deploy() {
  log "Uploading dist/ -> s3://$BUCKET/"

  # 1. Static icons
  aws s3 sync dist/ "s3://$BUCKET/" \
    --exclude "*.html" \
    --exclude "sw.js" \
    --exclude "manifest.webmanifest" \
    --exclude "error.html" \
    --exclude "rotor.mjs" \
    --exclude "docs/*" \
    --exclude "lib/*" \
    --cache-control "public, max-age=86400" \
    || die "Failed to upload static assets"

  # 2. Embeddable library & demo under /lib/ (unhashed filenames: short cache + revalidate)
  aws s3 sync --delete dist/lib/ "s3://$BUCKET/lib/" \
    --cache-control "public, max-age=300, must-revalidate" \
    || die "Failed to upload dist/lib/"

  # 3. Standalone CLI bundle & raw Markdown docs (short cache + revalidate)
  aws s3 cp dist/rotor.mjs "s3://$BUCKET/rotor.mjs" \
    --content-type "text/javascript; charset=utf-8" \
    --cache-control "public, max-age=300, must-revalidate" \
    || die "Failed to upload dist/rotor.mjs"
  if [[ -d dist/docs ]]; then
    aws s3 sync --delete dist/docs/ "s3://$BUCKET/docs/" \
      --cache-control "public, max-age=300, must-revalidate" \
      || die "Failed to upload dist/docs/"
  fi

  # 4. HTML, service worker, and web manifest: always revalidate so new deploys show up immediately.
  aws s3 sync dist/ "s3://$BUCKET/" \
    --exclude "*" \
    --include "*.html" \
    --include "sw.js" \
    --include "manifest.webmanifest" \
    --exclude "error.html" \
    --exclude "lib/*" \
    --exclude "docs/*" \
    --cache-control "no-cache" \
    || die "Failed to upload HTML/PWA files"

  log "Invalidating CloudFront distribution $DISTRIBUTION_ID"
  aws cloudfront create-invalidation \
    --no-cli-pager \
    --distribution-id "$DISTRIBUTION_ID" \
    --paths "/*" \
    --query 'Invalidation.Id' --output text \
    || die "CloudFront invalidation failed"
}

main() {
  preflight
  install_deps
  ./fixup.sh --no-recurse
  build
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "[dry-run] Would upload dist/ to s3://$BUCKET/ and invalidate CloudFront $DISTRIBUTION_ID"
    return 0
  fi
  deploy
  log "Deployed to https://$BUCKET/"
}

main
