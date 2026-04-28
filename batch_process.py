# filepath: batch_process.py
import bootstrap  # noqa: F401 — MUST be first import

import argparse
import sys


def main() -> None:
    parser = argparse.ArgumentParser(description="Echo batch TTS: xlsx → ZIP of MP3s")
    parser.add_argument("xlsx", help="Path to the Excel file")
    parser.add_argument("column", help="Column name containing text to synthesise")
    parser.add_argument("--lang", default="en", help="Language code (default: en)")
    parser.add_argument("--speaker", default=None, help="Built-in speaker name")
    parser.add_argument(
        "--speaker-wav", default=None, help="Path to a voice cloning WAV/MP3"
    )
    parser.add_argument(
        "--rows",
        default=None,
        help='Row indices: comma list "0,2,5" or range "0-49"',
    )
    parser.add_argument("--output", default="output", help="Output directory for MP3s")
    args = parser.parse_args()

    import pandas as pd

    from core.audio_converter import AudioConverter
    from api.tts_worker import _parse_row_indices
    from tts_core import EchoCore

    core = EchoCore()
    df = pd.read_excel(args.xlsx)
    row_indices = _parse_row_indices(args.rows, len(df))

    speaker_wav: str | None = None
    if args.speaker_wav:
        with open(args.speaker_wav, "rb") as fh:
            wav_bytes = fh.read()
        suffix = args.speaker_wav.rsplit(".", 1)[-1]
        from core.audio_converter import AudioConverter
        speaker_wav = AudioConverter.prepare_speaker_wav(wav_bytes, suffix)

    from core.batch_processor import BatchProcessor

    def on_progress(done: int, total: int) -> None:
        pct = int(done / max(total, 1) * 100)
        print(f"\r  {done}/{total} ({pct}%)", end="", flush=True)

    processor = BatchProcessor(core)
    processor.process_to_dir(
        df=df,
        column=args.column,
        lang=args.lang,
        speaker=args.speaker,
        speaker_wav=speaker_wav,
        output_dir=args.output,
        on_progress=on_progress,
        row_indices=row_indices,
    )
    print(f"\nDone. MP3s written to: {args.output}")


if __name__ == "__main__":
    main()
