"""Select the response language before normalisation or multilingual expansion."""
import re
from opencc import OpenCC

NAMES = {"en":"English", "zh-Hans":"Simplified Chinese", "zh-Hant":"Traditional Chinese",
         "ms":"Bahasa Melayu (Malaysian Malay)"}
_SCRIPT = OpenCC("t2s")
_MALAY = re.compile(r"\b(apa(kah)?|adakah|bagaimana(kah)?|siapa(kah)?|mana(kah)?|bila(kah)?|berapa(kah)?|mengapa|boleh(kah)?|saya|nak|bantu|tolong|senarai(kan)?|terangkan|jelaskan|syarat|permohonan|memohon|pendaftaran|perpustakaan|peperiksaan|jadual|kelas|kuliah|biasiswa|pelajar|pengajian|sarjana|semasa|semester ini|pengangkutan|kemudahan|kampus|penyelia|maklumat|laluan|tarikh|bas|yuran|latihan industri|bahasa melayu)\b",re.I)

def response_language(question: str) -> str:
    requested = re.search(r"(?:answer|reply|respond|write|jawab|balas)(?:\s+(?:in|dalam|using))?\s+(english|bahasa melayu|malay|bahasa malaysia|traditional chinese|simplified chinese|chinese|bm)\b|(?:请|請)?(?:用|以)(繁體中文|繁体中文|繁體|繁体|简体中文|簡體中文|简体|簡體|中文|英语|英語|英文|马来语|馬來語|马来文|馬來文)",question,re.I)
    if requested:
        name=(requested[1] or requested[2]).lower()
        if name.startswith(("繁","traditional")): return "zh-Hant"
        if name in {"english","英语","英語","英文"}: return "en"
        if name.startswith(("马","馬","bahasa","malay","bm")): return "ms"
        return "zh-Hans"
    if re.search(r"[\u3400-\u9fff]",question):
        return "zh-Hant" if _SCRIPT.convert(question)!=question else "zh-Hans"
    if _MALAY.search(question) and not re.match(r"^(what|how|who|where|when|can|which|give|show|explain|please)\b",question.strip(),re.I):
        return "ms"
    return "en"

def instruction(code: str) -> str:
    return (f"Write the entire final response in {NAMES[code]}, including headings and any abstention. "
            "Keep official names, course codes, URLs, email addresses and reference numbers intact. "
            "The language of retrieved passages must not change the reply language.")

def no_answer(code: str, english: str) -> str:
    return {
        "zh-Hans":"现有 UKM FTSM 资料不足以确认答案，请通过学院或学校官方渠道核实。",
        "zh-Hant":"現有 UKM FTSM 資料不足以確認答案，請透過學院或學校官方管道核實。",
        "ms":"Maklumat UKM FTSM yang tersedia tidak mencukupi untuk mengesahkan jawapan. Sila semak melalui saluran rasmi FTSM atau UKM.",
    }.get(code,english)
