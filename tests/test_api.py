import pytest

from audioshield.api import _clean_filename
from audioshield.inference import decision_score, segment_windows, verdict_windows

from .conftest import wav_bytes


def upload(client, data, name="clip.wav"):
    return client.post("/api/detect", files={"file": (name, data, "audio/wav")})


def test_health(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["threshold"] == 0.035


def test_detect_fake_is_consistent(client):
    r = upload(client, wav_bytes(amp=0.5))
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "fake"
    assert body["fake_probability"] >= body["threshold"]
    assert body["confidence"] > 0.5
    assert body["decision_score"] > 0.5
    assert all(s["verdict"] == "fake" for s in body["segments"])
    assert body["audio"]["duration_seconds"] == pytest.approx(2.0)
    assert len(body["signal"]["envelope"]) == 160


def test_detect_real_confidence_refers_to_verdict(client):
    body = upload(client, wav_bytes(amp=0.01)).json()
    assert body["verdict"] == "real"
    assert body["fake_probability"] < body["threshold"]
    # Confidence is in the verdict shown, never the probability of the other class.
    assert body["confidence"] == pytest.approx(1 - body["decision_score"], abs=1e-3)
    assert body["confidence"] > 0.5


@pytest.mark.parametrize(
    "path",
    [
        "/../secret.txt",
        "/%2e%2e/secret.txt",
        "/..%2fsecret.txt",
        "/..%5csecret.txt",
        "/assets/..%2f..%2fsecret.txt",
        "/C:%2fWindows%2fwin.ini",
        "/%2fetc%2fpasswd",
    ],
)
def test_no_path_traversal(client, path):
    r = client.get(path)
    assert "TOP SECRET" not in r.text
    assert "[fonts]" not in r.text and "root:" not in r.text


def test_static_files_served(client):
    assert client.get("/").status_code == 200
    assert client.get("/assets/app.js").text == "console.log(1)"
    assert client.get("/missing.js").status_code == 404


def test_rejects_non_audio_with_400(client):
    r = upload(client, b"this is not audio at all" * 10, "x.wav")
    assert r.status_code == 400
    assert "Format not recognised" not in r.text
    assert "temp_" not in r.text


def test_rejects_empty_and_silent_and_short(client):
    assert upload(client, b"").status_code == 400
    assert upload(client, wav_bytes(amp=0.0)).status_code == 400
    assert upload(client, wav_bytes(seconds=0.2)).status_code == 400


def test_rejects_large_upload_with_413(make_client):
    with make_client(max_upload_mb=0.5) as c:
        r = upload(c, b"\0" * (2 * 1024 * 1024))
        assert r.status_code == 413


def test_rejects_large_streamed_upload(make_client):
    with make_client(max_upload_mb=0.5) as c:

        def chunks():
            yield (
                b'--x\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\n'
                b"Content-Type: audio/wav\r\n\r\n"
            )
            for _ in range(40):
                yield b"\0" * 65536
            yield b"\r\n--x--\r\n"

        r = c.post(
            "/api/detect",
            content=chunks(),
            headers={"content-type": "multipart/form-data; boundary=x"},
        )
        assert r.status_code == 413


def test_long_audio_is_truncated_and_reported(make_client):
    with make_client(max_analysis_seconds=5) as c:
        body = upload(c, wav_bytes(seconds=12)).json()
        assert body["audio"]["truncated"] is True
        assert body["audio"]["analysed_seconds"] == pytest.approx(5.0)
        assert body["audio"]["duration_seconds"] == pytest.approx(12.0)


def test_stereo_and_other_rates(client):
    body = upload(client, wav_bytes(sr=44_100, channels=2)).json()
    assert body["audio"]["channels"] == 2
    assert body["audio"]["sample_rate"] == 44_100


def test_flac_upload(client):
    assert upload(client, wav_bytes(fmt="FLAC"), "a.flac").status_code == 200


def test_filename_is_sanitised(client):
    body = upload(client, wav_bytes(), "../../etc/passwd.wav").json()
    assert body["audio"]["filename"] == "passwd.wav"
    assert _clean_filename("a\x00b\x1f.wav") == "ab.wav"
    assert _clean_filename(None) == "upload"


def test_no_cors_by_default(client):
    r = client.options(
        "/api/detect",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in r.headers


def test_cors_allowlist_without_credentials(make_client):
    with make_client(cors_origins=["https://good.example"]) as c:
        ok = c.get("/api/health", headers={"Origin": "https://good.example"})
        bad = c.get("/api/health", headers={"Origin": "https://evil.example"})
        assert ok.headers["access-control-allow-origin"] == "https://good.example"
        assert "access-control-allow-credentials" not in ok.headers
        assert "access-control-allow-origin" not in bad.headers


def test_security_headers(client):
    h = client.get("/").headers
    assert h["x-content-type-options"] == "nosniff"
    assert "frame-ancestors" in h["content-security-policy"]


def test_decision_score_centres_on_threshold():
    assert decision_score(0.035, 0.035) == pytest.approx(0.5)
    assert decision_score(0.9, 0.035) > 0.99
    assert decision_score(0.001, 0.035) < 0.05


def test_windows():
    sr = 16_000
    assert verdict_windows(5 * sr) == [(0, 5 * sr)]
    assert verdict_windows(13 * sr) == [(0, 6 * sr), (6 * sr, 12 * sr)]  # 1 s tail dropped
    assert verdict_windows(15 * sr)[-1] == (12 * sr, 15 * sr)
    assert segment_windows(sr) == [(0, sr)]
    segs = segment_windows(30 * sr)
    assert len(segs) == 8 and segs[-1][1] == 30 * sr
