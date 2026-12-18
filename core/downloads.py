"""Поиск свежего архива обновлений в каталоге загрузок."""
import os
import re

from .settings import DOWNLOADS_DIR


def _find_latest_zip():
    if not os.path.exists(DOWNLOADS_DIR):
        return None
    pattern = re.compile(r'^snbld_resvap_\d+\.\d+\.\d+\.zip$')
    files = [f for f in os.listdir(DOWNLOADS_DIR) if pattern.match(f)]
    if not files:
        return None
    return sorted(files)[-1]
