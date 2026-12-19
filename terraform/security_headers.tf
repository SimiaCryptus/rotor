# Security headers and CSP for Rotor (encrypted notebooks, Milkdown/CDN, Google Drive sync)
resource "aws_cloudfront_response_headers_policy" "security_headers" {
  name    = "${replace(var.domain_name, ".", "-")}-security-headers"
  comment = "Security headers and CSP for Rotor (encrypted notebooks, Milkdown/CDN, Google Drive sync)"

  security_headers_config {
    content_security_policy {
      content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net https://esm.sh https://apis.google.com https://accounts.google.com; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src 'self' data: https://cdn.jsdelivr.net; img-src 'self' data: blob: https:; worker-src 'self' blob:; connect-src 'self' blob: data: https://cdn.jsdelivr.net https://esm.sh https://www.googleapis.com https://accounts.google.com https://*.cognotik.com; frame-src 'self' blob: data: https://*.cognotik.com https://accounts.google.com https://docs.google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://*.cognotik.com"
      override                = true
    }

    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      override                   = true
    }

    content_type_options {
      override = true
    }

    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }

  custom_headers_config {
    items {
      header   = "Permissions-Policy"
      value    = "camera=(), microphone=(), geolocation=()"
      override = true
    }
  }
}
