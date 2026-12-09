export type Verdict = "real" | "fake";

export interface Segment {
  start: number;
  end: number;
  fake_probability: number;
  decision_score: number;
  above_threshold: boolean;
}

export interface DetectResult {
  verdict: Verdict;
  fake_probability: number;
  decision_score: number;
  confidence: number;
  threshold: number;
  windows_scored: number;
  segments: Segment[];
  signal: {
    warnings: ("quiet" | "over_full_scale")[];
    peak_dbfs: number;
    rms_dbfs: number;
    clipped_fraction: number;
    active_fraction: number;
    envelope: number[];
  };
  inference_seconds: number;
  audio: {
    filename: string;
    format: string;
    size_bytes: number;
    duration_seconds: number;
    analysed_seconds: number;
    sample_rate: number;
    channels: number;
    truncated: boolean;
  };
  model: string;
}

export interface Health {
  status: "ok" | "loading";
  version: string;
  model: string;
  threshold: number;
  limits: { max_upload_mb: number; max_analysis_seconds: number };
}

export interface Sample {
  url: string;
  name: string;
  dataset: string;
  label: Verdict;
}

export class ApiError extends Error {}

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") return body.detail;
  } catch {
    /* not JSON */
  }
  if (res.status === 413) return "That file is too large.";
  if (res.status === 503) return "The model is still warming up. Try again in a few seconds.";
  return `The server answered ${res.status}. Please try again.`;
}

export async function detect(file: File, signal?: AbortSignal): Promise<DetectResult> {
  const form = new FormData();
  form.append("file", file);
  let res: Response;
  try {
    res = await fetch("/api/detect", { method: "POST", body: form, signal });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError("Could not reach the server. Check your connection and try again.");
  }
  if (!res.ok) throw new ApiError(await readError(res));
  return res.json();
}

export async function getHealth(): Promise<Health | null> {
  try {
    const res = await fetch("/api/health");
    return res.ok ? res.json() : null;
  } catch {
    return null;
  }
}

export async function getSamples(): Promise<Sample[]> {
  try {
    const res = await fetch("/api/samples");
    return res.ok ? res.json() : [];
  } catch {
    return [];
  }
}

export async function sampleToFile(sample: Sample): Promise<File> {
  const res = await fetch(sample.url);
  if (!res.ok) throw new ApiError("Could not load that sample.");
  const blob = await res.blob();
  return new File([blob], `${sample.name}.wav`, { type: "audio/wav" });
}
