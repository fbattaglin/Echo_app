# filepath: echo.py
import bootstrap  # noqa: F401 — MUST be first import

import streamlit as st

from core.audio_converter import AudioConverter, temp_speaker_wav
from tts_core import EchoCore

st.set_page_config(page_title="Echo TTS", page_icon="🔊")
st.title("Echo — Text to Speech")

LANGUAGES = [
    "en", "es", "fr", "de", "it", "pt", "pl", "tr",
    "ru", "nl", "cs", "ar", "zh-cn", "hu", "ko", "ja",
]

@st.cache_resource
def get_core() -> EchoCore:
    core = EchoCore()
    core.load_model()
    return core


core = get_core()
speakers = core.get_speakers()

with st.form("tts_form"):
    text = st.text_area("Text", height=200, max_chars=10_000)
    lang = st.selectbox("Language", LANGUAGES)
    speaker_name = st.selectbox("Speaker", [""] + speakers) if speakers else None
    voice_file = st.file_uploader("Voice clone (WAV/MP3)", type=["wav", "mp3"])
    submitted = st.form_submit_button("Synthesize")

if submitted and text.strip():
    import tempfile, os

    with st.spinner("Synthesizing…"):
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            wav_path = tmp.name
        mp3_path = wav_path.replace(".wav", ".mp3")

        try:
            if voice_file:
                suffix = voice_file.name.rsplit(".", 1)[-1]
                with temp_speaker_wav(voice_file.read(), suffix) as spk_wav:
                    core.generate_audio(text, None, spk_wav, lang, wav_path)
            else:
                spk = speaker_name if speaker_name else None
                core.generate_audio(text, spk, None, lang, wav_path)

            AudioConverter.to_mp3(wav_path, mp3_path)
            with open(mp3_path, "rb") as f:
                st.audio(f.read(), format="audio/mp3")
        finally:
            for p in (wav_path, mp3_path):
                if os.path.exists(p):
                    os.unlink(p)
