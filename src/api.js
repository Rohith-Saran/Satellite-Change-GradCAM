/**
 * API client for Explainable Satellite Change Detection backend.
 * Connects to FastAPI service on Render (or custom VITE_API_URL).
 */

const BASE = (
  import.meta.env.VITE_API_URL || "https://satellite-change-gradcam.onrender.com"
).replace(/\/$/, "");

const TIMEOUT_MS = 90_000; // 90 seconds (accommodates free Render cold starts)

/**
 * Custom API Error class with HTTP status code and user-friendly message.
 */
export class ApiError extends Error {
  constructor(message, status = 0, detail = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Unified fetch wrapper with timeout, status checks, and detailed error mapping.
 */
async function apiRequest(path, options = {}) {
  const url = `${BASE}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  if (import.meta.env.DEV) {
    console.debug(`[API Request] ${options.method || "GET"} ${url}`);
  }

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (import.meta.env.DEV) {
      console.debug(`[API Response] ${res.status} ${url}`);
    }

    if (!res.ok) {
      let detail = null;
      try {
        const errJson = await res.json();
        detail = errJson.detail || errJson.error || JSON.stringify(errJson);
      } catch {
        detail = await res.text().catch(() => null);
      }

      if (res.status === 413) {
        throw new ApiError(
          "File size too large (maximum 15 MB per image).",
          413,
          detail
        );
      }
      if (res.status === 422) {
        throw new ApiError(
          detail ? `Validation error: ${detail}` : "Invalid input parameters.",
          422,
          detail
        );
      }
      if (res.status >= 500) {
        throw new ApiError(
          "Backend server error. If the server is restarting, please retry in a moment.",
          res.status,
          detail
        );
      }
      throw new ApiError(
        detail || `Request failed with status ${res.status}.`,
        res.status,
        detail
      );
    }

    // Handle binary / blob vs json
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return await res.json();
    }
    return await res.blob();
  } catch (err) {
    clearTimeout(timer);

    if (err instanceof ApiError) {
      throw err;
    }

    if (err.name === "AbortError") {
      throw new ApiError(
        "Request timed out. The free Render instance may be spinning up from sleep; please try again.",
        408
      );
    }

    // Network / CORS failure
    throw new ApiError(
      "Unable to connect to backend server. Please verify your network connection or try again shortly.",
      0
    );
  }
}

/**
 * GET /api/health
 * Returns { status, mode, device, version, weights_loaded }
 */
export async function getHealth() {
  return await apiRequest("/api/health");
}

/**
 * GET /api/scenarios
 * Returns array of scenario metadata
 */
export async function getScenarios() {
  return await apiRequest("/api/scenarios");
}

/**
 * GET /api/presets
 * Returns list of preset pairs [{ id, scenario_id, name, t1_url, t2_url }]
 */
export async function getPresets() {
  return await apiRequest("/api/presets");
}

/**
 * Helper to construct direct image URL for a preset pass (t1 or t2)
 */
export function presetImageUrl(id, which) {
  return `${BASE}/api/presets/${encodeURIComponent(id)}/${encodeURIComponent(which)}`;
}

/**
 * POST /api/predict
 * Accepts either { t1: File, t2: File } or { presetId: string }, plus optional threshold, align, explain.
 * Returns { job_id, mode, image_size, mask_png_base64, heatmap_png_base64, overlay_png_base64, heatmap_type, stats, alignment, timings_ms, warnings, disclaimer }
 */
export async function predict({
  t1 = null,
  t2 = null,
  presetId = null,
  threshold = 0.5,
  align = true,
  explain = true,
} = {}) {
  const formData = new FormData();

  if (t1 && t2) {
    formData.append("t1", t1);
    formData.append("t2", t2);
  } else if (presetId) {
    formData.append("preset_id", presetId);
  } else {
    throw new ApiError("Please provide either both image files or a preset ID.", 400);
  }

  formData.append("threshold", String(threshold ?? 0.5));
  formData.append("align", String(Boolean(align)));
  formData.append("explain", String(Boolean(explain)));

  return await apiRequest("/api/predict", {
    method: "POST",
    body: formData,
    // Do NOT set Content-Type header; browser must set multipart/form-data with boundary
  });
}

/**
 * GET /api/export/{jobId}/geojson
 * Returns Blob representing the GeoJSON file
 */
export async function exportGeoJson(jobId) {
  return await apiRequest(`/api/export/${encodeURIComponent(jobId)}/geojson`);
}

/**
 * GET /api/export/{jobId}/report
 * Returns Blob or JSON audit report
 */
export async function exportReport(jobId) {
  return await apiRequest(`/api/export/${encodeURIComponent(jobId)}/report`);
}

/**
 * GET /api/metrics
 * Returns evaluation metrics { precision, recall, f1, iou, dataset, split, num_test_images, date, note }
 */
export async function getMetrics() {
  return await apiRequest("/api/metrics");
}
