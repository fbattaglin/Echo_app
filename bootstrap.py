# filepath: bootstrap.py
#
# MUST be `import bootstrap` as the very first statement in every entry point.
# Sets up environment variables and monkeypatches before any TTS/torch import.
#
import builtins
import os
from pathlib import Path

# ---------------------------------------------------------------------------
# 1. Environment variables
# ---------------------------------------------------------------------------
_HOME = str(Path.home())
os.environ.setdefault("HOME", _HOME)
os.environ["TTS_HOME"] = str(Path(_HOME) / ".local" / "share" / "tts")
os.environ["HF_HOME"] = str(Path(_HOME) / ".cache" / "huggingface")
os.environ["TORCH_HOME"] = str(Path(_HOME) / ".cache" / "torch")
os.environ["XDG_CACHE_HOME"] = str(Path(_HOME) / ".cache")

# Auto-accept the Coqui CPML non-commercial license so the TTS library
# never prompts for stdin input in a server context.
# Users of this software implicitly agree to https://coqui.ai/cpml.
os.environ["COQUI_TOS_AGREED"] = "1"

# HF_HUB_OFFLINE and TRANSFORMERS_OFFLINE must NOT be set unconditionally:
# XTTS uses transformers tokenizers that require a network fetch on first run.
# We leave these unset and let the TTS/HF libraries use their own caching logic.


# ---------------------------------------------------------------------------
# 2. Path redirect helper
#    Rewrites any /root/… path to the equivalent under the real user home.
# ---------------------------------------------------------------------------
def _redirect(path: object) -> object:
    if isinstance(path, str) and path.startswith("/root/"):
        return _HOME + path[5:]
    if isinstance(path, Path) and str(path).startswith("/root/"):
        return Path(_HOME + str(path)[5:])
    return path


# ---------------------------------------------------------------------------
# 3. os patches — redirect /root/... paths transparently
# ---------------------------------------------------------------------------
_orig_makedirs = os.makedirs
_orig_exists = os.path.exists
_orig_remove = os.remove
_orig_open = builtins.open


def _makedirs(name, mode=0o777, exist_ok=False):
    return _orig_makedirs(_redirect(name), mode=mode, exist_ok=exist_ok)


def _exists(path):
    return _orig_exists(_redirect(path))


def _remove(path):
    return _orig_remove(_redirect(path))


def _open(file, mode="r", *args, **kwargs):
    return _orig_open(_redirect(file), mode, *args, **kwargs)


os.makedirs = _makedirs
os.path.exists = _exists
os.remove = _remove
builtins.open = _open


# ---------------------------------------------------------------------------
# 4. torch.load patch — force weights_only=False (Coqui uses pickle weights)
# ---------------------------------------------------------------------------
def _patch_torch_load() -> None:
    try:
        import torch

        _orig_load = torch.load

        def _load(f, map_location=None, pickle_module=None, **kwargs):
            kwargs["weights_only"] = False
            return _orig_load(_redirect(f), map_location=map_location,
                              pickle_module=pickle_module, **kwargs)

        torch.load = _load
    except ImportError:
        pass  # torch not yet installed — will be applied once available


_patch_torch_load()


# ---------------------------------------------------------------------------
# 5. Coqui internals patches
# ---------------------------------------------------------------------------
def _patch_coqui() -> None:
    # 5a. get_user_data_dir → always returns TTS_HOME
    try:
        import TTS.utils.manage as _manage

        def _get_user_data_dir(appname: str) -> str:
            return os.environ["TTS_HOME"]

        _manage.get_user_data_dir = _get_user_data_dir
    except ImportError:
        pass

    # 5b. BarkConfig patches (optional — only present if Bark model cached locally)
    try:
        # Bark imports a tokenizer at class-definition time; this fails when
        # the tokenizer is not in the local HF cache. Catch everything so that
        # bootstrap never blocks normal XTTS usage.
        from TTS.tts.configs.bark_config import BarkConfig  # type: ignore

        BarkConfig.REMOTE_BASE_URL = BarkConfig.REMOTE_BASE_URL.replace(  # type: ignore
            "/tree/main/", "/resolve/main/"
        )
        BarkConfig.CACHE_DIR = os.path.join(os.environ["HF_HOME"], "bark")  # type: ignore

        _orig_post_init = getattr(BarkConfig, "__post_init__", None)

        def _post_init(self):  # type: ignore
            if _orig_post_init:
                _orig_post_init(self)
            self.CACHE_DIR = os.path.join(os.environ["HF_HOME"], "bark")

        BarkConfig.__post_init__ = _post_init  # type: ignore
    except Exception:  # noqa: BLE001
        pass


_patch_coqui()
