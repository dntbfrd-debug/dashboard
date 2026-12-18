"""Отправка сообщений и файлов в Telegram и VK."""
import os
import sys

import requests

from .settings import BOT_TOKEN, GROUP_CHAT_ID, TG_API, VK_API_TOKEN


def send_telegram_message(chat_id, text):
    url = f"{TG_API}/bot{BOT_TOKEN}/sendMessage"
    data = {"chat_id": chat_id, "text": text, "parse_mode": "HTML"}
    try:
        requests.post(url, data=data, timeout=5)
    except Exception as e:
        sys.stderr.write(f"Ошибка отправки в Telegram: {e}\n")


def send_vk_message(user_id, text, attachment=None):
    import random
    if isinstance(user_id, str) and ',' in user_id:
        ids = [x.strip() for x in user_id.split(',')]
    elif isinstance(user_id, (list, tuple)):
        ids = list(user_id)
    else:
        ids = [user_id]
    results = []
    for uid in ids:
        url = "https://api.vk.com/method/messages.send"
        data = {
            "user_id": uid,
            "message": text,
            "random_id": random.randint(0, 2147483647),
            "access_token": VK_API_TOKEN,
            "v": "5.199"
        }
        if attachment:
            data["attachment"] = attachment
        try:
            r = requests.post(url, data=data, timeout=10)
            result = r.json()
            if "error" in result:
                sys.stderr.write(f"VK API error (uid={uid}): {result['error']}\n")
                results.append(None)
            else:
                results.append(result)
        except Exception as e:
            sys.stderr.write(f"VK send error (uid={uid}): {e}\n")
            results.append(None)
    return results[0] if results else None


def upload_vk_photo(filepath):
    url = "https://api.vk.com/method/photos.getMessagesUploadServer"
    try:
        r = requests.post(url, data={"access_token": VK_API_TOKEN, "v": "5.199"}, timeout=10)
        upload_data = r.json()
    except Exception as e:
        sys.stderr.write(f"VK getUploadServer error: {e}\n")
        return None

    if "error" in upload_data:
        sys.stderr.write(f"VK getUploadServer error: {upload_data['error']}\n")
        return None

    upload_url = upload_data["response"]["upload_url"]

    try:
        with open(filepath, "rb") as f:
            r = requests.post(upload_url, files={"photo": (os.path.basename(filepath), f)}, timeout=30)
        photo_data = r.json()
    except Exception as e:
        sys.stderr.write(f"VK upload photo error: {e}\n")
        return None

    if "error" in photo_data:
        sys.stderr.write(f"VK upload photo error: {photo_data['error']}\n")
        return None

    save_url = "https://api.vk.com/method/photos.saveMessagesPhoto"
    save_params = {
        "access_token": VK_API_TOKEN,
        "v": "5.199",
        "photo": photo_data["photo"],
        "server": photo_data["server"],
        "hash": photo_data["hash"]
    }
    try:
        r = requests.post(save_url, data=save_params, timeout=10)
        save_result = r.json()
    except Exception as e:
        sys.stderr.write(f"VK savePhoto error: {e}\n")
        return None

    if "error" in save_result:
        sys.stderr.write(f"VK savePhoto error: {save_result['error']}\n")
        return None

    photo = save_result["response"][0]
    return f"photo{photo['owner_id']}_{photo['id']}"


def generate_invite_link():
    url = f"{TG_API}/bot{BOT_TOKEN}/createChatInviteLink"
    data = {"chat_id": GROUP_CHAT_ID, "member_limit": 1, "expire_date": None}
    try:
        response = requests.post(url, json=data, timeout=10)
        result = response.json()
        if result.get("ok"):
            return result["result"]["invite_link"]
        else:
            sys.stderr.write(f"Ошибка создания ссылки: {result}\n")
            return None
    except Exception as e:
        sys.stderr.write(f"Ошибка при создании ссылки: {e}\n")
        return None
