#!/usr/bin/env python3
"""Generate native neural Nepali MP3 clips for Maya using edge-tts.

Synthesizes the Devanagari `spokenNe` text so pronunciation is 100% native
Nepali, while saving files under Romanized phrase IDs and word slugs.

Voices:
  - hemkala: ne-NP-HemkalaNeural (natural female voice)
  - sagar:   ne-NP-SagarNeural   (natural male voice)
"""

from __future__ import annotations

import asyncio
import re
import shutil
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
AUDIO_DIR = ROOT / "public" / "audio"

VOICES = {
    "hemkala": "ne-NP-HemkalaNeural",
    "sagar": "ne-NP-SagarNeural",
}

MAX_PASSES = 4

ENTRY_RE = re.compile(
    r"\{\s*id:\s*'([^']+)'\s*,\s*neText:\s*'([^']+)'\s*,\s*spokenNe:\s*'([^']+)'",
    re.MULTILINE,
)

# Explicit Romanized -> Devanagari mapping for common particles, slang & English loanwords
ROMAN_TO_DEVANAGARI: dict[str, str] = {
    "k": "के",
    "ke": "के",
    "ma": "म",
    "maile": "मैले",
    "malai": "मलाई",
    "mero": "मेरो",
    "merai": "मेरै",
    "timi": "तिमी",
    "timilai": "तिमीलाई",
    "timro": "तिम्रो",
    "timile": "तिमीले",
    "tapai": "तपाईं",
    "tapaiko": "तपाईंको",
    "cha": "छ",
    "chau": "छौ",
    "chu": "छु",
    "ho": "हो",
    "hau": "हौ",
    "ni": "नि",
    "na": "न",
    "hai": "है",
    "la": "ल",
    "ta": "त",
    "ra": "र",
    "ani": "अनि",
    "bho": "भयो",
    "bhayo": "भयो",
    "bhako": "भएको",
    "chaina": "छैन",
    "huncha": "हुन्छ",
    "hudaina": "हुँदैन",
    "haina": "हैन",
    "garchu": "गर्छु",
    "gara": "गर",
    "garne": "गर्ने",
    "gari": "गरि",
    "rako": "राखेको",
    "aairako": "आइरहेको",
    "lagyo": "लाग्यो",
    "lagcha": "लाग्छ",
    "lagla": "लाग्ला",
    "khana": "खाना",
    "khau": "खाऊ",
    "khayau": "खायौ",
    "khanu": "खानु",
    "khicham": "खिचौं",
    "sanchai": "सन्चै",
    "naam": "नाम",
    "ramro": "राम्रो",
    "ramri": "राम्री",
    "maya": "माया",
    "yaad": "याद",
    "aayo": "आयो",
    "aau": "आऊ",
    "aaunus": "आउनुस्",
    "jau": "जाऊ",
    "jaam": "जाम",
    "jandai": "जाँदै",
    "sanga": "सँग",
    "bhok": "भोक",
    "tirkha": "तिर्खा",
    "thakai": "थकाइ",
    "nindra": "निन्द्रा",
    "bujhina": "बुझिनँ",
    "bujhyau": "बुझ्यौ",
    "bistaarai": "बिस्तारै",
    "bhana": "भन",
    "nepali": "नेपाली",
    "sikdai": "सिक्दै",
    "dhanyabaad": "धन्यवाद",
    "kei": "केही",
    "ekchin": "एकछिन",
    "ekchinma": "एकछिनमा",
    "thaha": "थाहा",
    "ehh": "ए",
    "sachi": "साँच्चै",
    "maaf": "माफ",
    "garnus": "गर्नुस्",
    "yesko": "यसको",
    "artha": "अर्थ",
    "ghar": "घर",
    "gharmai": "घरमै",
    "pachi": "पछि",
    "bhetamla": "भेटौंला",
    "bhetaula": "भेटौंला",
    "bhetam": "भेटौं",
    "bhetne": "भेट्ने",
    "bhetna": "भेट्न",
    "bhetera": "भेटेर",
    "yo": "यो",
    "euta": "एउटा",
    "dinus": "दिनुस्",
    "piro": "पिरो",
    "ali": "अलि",
    "kam": "कम",
    "chiya": "चिया",
    "momo": "मम",
    "plate": "प्लेट",
    "bill": "बिल",
    "mitho": "मिठो",
    "aghaye": "अघाएँ",
    "kati": "कति",
    "paryo": "पर्यो",
    "milaunu": "मिलाउनु",
    "toilet": "ट्वाइलेट",
    "kata": "कता",
    "yaha": "यहाँ",
    "roknus": "रोक्नुस्",
    "sidha": "सिधा",
    "baya": "बायाँ",
    "daya": "दायाँ",
    "aaja": "आज",
    "kasto": "कस्तो",
    "garmi": "गर्मी",
    "jado": "जाडो",
    "pani": "पानी",
    "paani": "पानी",
    "parna": "पर्न",
    "aai": "आइ",
    "puge": "पुगें",
    "ber": "बेर",
    "kurayau": "कुरायौ",
    "thik": "ठिक",
    "aba": "अब",
    "plan": "प्लान",
    "foto": "फोटो",
    "location": "लोकेशन",
    "pathau": "पठाऊ",
    "bahira": "बाहिर",
    "help": "हेल्प",
    "birse": "बिर्सें",
    "sakyoo": "सकियो",
    "pheri": "फेरि",
    "namaste": "नमस्ते",
    "hunuhuncha": "हुनुहुन्छ",
    "dherai": "धेरै",
    "khushi": "खुसी",
    "bolnus": "बोल्नुस्",
    "bhitra": "भित्र",
    "basnus": "बस्नुस्",
    "bata": "बाट",
    "sajilo": "सजिलो",
    "indonesia": "इन्डोनेसिया",
    "haru": "हरू",
    "sabai": "सबै",
    "dekhinchau": "देखिन्छौ",
    "cute": "क्युट",
    "sweet": "स्विट",
    "angalo": "अँगालो",
    "hala": "हाल",
    "halchu": "हाल्छु",
    "chumma": "चुम्मा",
    "deu": "देऊ",
    "haat": "हात",
    "samau": "समाऊ",
    "kura": "कुरा",
    "garda": "गर्दा",
    "maja": "मज्जा",
    "haso": "हाँसो",
    "man": "मन",
    "parcha": "पर्छ",
    "parchau": "पर्छौ",
    "aawaj": "आवाज",
    "sunna": "सुन्न",
    "bina": "बिना",
    "jhyau": "झ्याउ",
    "chito": "छिटो",
    "bela": "बेला",
    "rati": "राति",
    "call": "कल",
    "garam": "गरौं",
    "garamla": "गरौंला",
    "basna": "बस्न",
    "sadhai": "सधैं",
    "saath": "साथ",
    "najar": "नजर",
    "favorite": "फेभरेट",
    "manche": "मान्छे",
    "suta": "सुत",
    "good": "गुड",
    "morning": "मर्निङ",
    "night": "नाइट",
    "uthyau": "उठ्यौ",
    "pugera": "पुगेर",
    "message": "म्यासेज",
    "nabirsi": "नबिर्सी",
    "aaram": "आराम",
    "huda": "हुँदा",
    "samaya": "समय",
    "bitcha": "बित्छ",
    "aatur": "आतुर",
    "narisau": "नरिसाऊ",
    "handsome": "ह्यान्डसम",
    "dekheko": "देखेको",
    "piu": "पिऊ",
    "din": "दिन",
    "banayau": "बनायौ",
    "kaam": "काम",
    "milcha": "मिल्छ",
    "smart": "स्मार्ट",
    "sunda": "सुन्दा",
    "sapana": "सपना",
    "dekha": "देख",
    "risako": "रिसाएको",
    "jiskako": "जिस्काएको",
    "matra": "मात्र",
    "busy": "बिजी",
    "guff": "गफ",
    "over": "ओभर",
    "funny": "फन्नी",
    "hasayau": "हँसायौ",
    "reply": "रिप्लाई",
    "badmash": "बदमास",
    "kina": "किन",
    "chup": "चुप",
    "lageko": "लागेको",
    "bata": "बता",
    "sorry": "सरी",
    "dhilo": "ढिलो",
    "gare": "गरें",
    "kaamma": "काममा",
    "thiye": "थिएँ",
    "tension": "टेन्सन",
    "leu": "लेऊ",
    "chill": "चिल",
    "bato": "बाटो",
    "batoma": "बाटोमा",
    "aaisakyo": "आइसक्यो",
    "bholi": "भोलि",
    "lastai": "लास्टै",
    "free": "फ्री",
    "babal": "बबाल",
    "khatra": "खतरा",
    "dammi": "दामी",
    "hawa": "हावा",
    "ekdam": "एकदम",
    "vibe": "भाइब",
    "milyo": "मिल्यो",
    "solti": "सोल्टी",
    "soltini": "सोल्टिनी",
    "dai": "दाइ",
    "didi": "दिदी",
    "bhai": "भाइ",
    "bahini": "बहिनी",
    "pakka": "पक्का",
    "bhaigo": "भइगो",
    "choddeu": "छोडिदेऊ",
    "j": "जे",
    "hos": "होस्",
    "yaar": "यार",
}


def clean_spoken_devanagari(text: str) -> str:
    cleaned = re.sub(r"\s*\([^)]*\)", "", text)
    cleaned = re.sub(r"\s*/\s*", ", ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    cleaned = re.sub(r",\s*,+", ",", cleaned)
    return cleaned


def word_slug(token: str) -> str:
    return re.sub(r"[^a-z0-9]", "", token.lower())


def clean_dev_token(token: str) -> str:
    return re.sub(r"[।,?!.;:\"'()]+", "", token).strip()


def extract_phrases() -> list[tuple[str, str, str]]:
    phrases: list[tuple[str, str, str]] = []
    seen_ids: set[str] = set()
    for ts_file in sorted(DATA_DIR.glob("phrases-*.ts")):
        content = ts_file.read_text(encoding="utf-8")
        for match in ENTRY_RE.finditer(content):
            phrase_id, ne_text, spoken_ne = match.group(1), match.group(2), match.group(3)
            if phrase_id in seen_ids:
                continue
            seen_ids.add(phrase_id)
            phrases.append((phrase_id, ne_text, spoken_ne))
    return phrases


def extract_words(phrases: list[tuple[str, str, str]]) -> dict[str, tuple[str, str]]:
    """Return mapping: slug -> (roman_word, devanagari_spoken_word)."""
    words: dict[str, tuple[str, str]] = {}

    for _, ne_text, spoken_ne in phrases:
        # Handle "/" cleanly by splitting both on whitespace and "/"
        roman_raw = [t for t in re.split(r"[\s/]+", ne_text) if t.strip()]
        dev_raw = [clean_dev_token(t) for t in re.split(r"[\s/,]+", spoken_ne) if clean_dev_token(t)]

        roman_clean: list[tuple[str, str]] = []
        for rt in roman_raw:
            spoken = re.sub(r"^[^\w]+|[^\w'’]+$", "", rt)
            slug = word_slug(spoken)
            if slug:
                roman_clean.append((slug, spoken))

        aligned = len(roman_clean) == len(dev_raw)
        for i, (slug, roman_word) in enumerate(roman_clean):
            if slug in words:
                continue
            if slug in ROMAN_TO_DEVANAGARI:
                words[slug] = (roman_word, ROMAN_TO_DEVANAGARI[slug])
            elif aligned:
                words[slug] = (roman_word, dev_raw[i])
            else:
                words[slug] = (roman_word, roman_word)

    return words


def copy_matching_single_words(
    phrases: list[tuple[str, str, str]],
) -> int:
    """Reuse identical single-word phrase MP3s in words/ (and vice versa) to skip duplicate calls."""
    copied = 0
    for voice_key in VOICES:
        p_dir = AUDIO_DIR / voice_key
        w_dir = AUDIO_DIR / "words" / voice_key
        p_dir.mkdir(parents=True, exist_ok=True)
        w_dir.mkdir(parents=True, exist_ok=True)
        for phrase_id, ne_text, _ in phrases:
            tokens = [t for t in ne_text.split() if word_slug(t)]
            if len(tokens) != 1:
                continue
            slug = word_slug(tokens[0])
            p_path = p_dir / f"{phrase_id}.mp3"
            w_path = w_dir / f"{slug}.mp3"
            p_ok = p_path.exists() and p_path.stat().st_size > 1000
            w_ok = w_path.exists() and w_path.stat().st_size > 1000
            if p_ok and not w_ok:
                shutil.copy2(p_path, w_path)
                copied += 1
            elif w_ok and not p_ok:
                shutil.copy2(w_path, p_path)
                copied += 1
    return copied


async def synthesize_one(
    sem: asyncio.Semaphore,
    voice_name: str,
    text: str,
    out_path: Path,
) -> str:
    if out_path.exists() and out_path.stat().st_size > 0:
        return "skipped"

    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_suffix(".mp3.tmp")

    last_err: Exception | None = None
    async with sem:
        for attempt in range(1, 5):
            try:
                communicate = edge_tts.Communicate(text, voice_name)
                await communicate.save(str(tmp_path))
                if not tmp_path.exists() or tmp_path.stat().st_size == 0:
                    raise RuntimeError("Empty audio file produced")
                tmp_path.replace(out_path)
                return "generated"
            except Exception as exc:  # noqa: BLE001
                last_err = exc
                if tmp_path.exists():
                    tmp_path.unlink(missing_ok=True)
                if attempt < 4:
                    await asyncio.sleep(1.2 * attempt)

    raise RuntimeError(f"Failed {out_path.relative_to(ROOT)} ({text!r}): {last_err}")


async def run_pass(
    phrases: list[tuple[str, str, str]],
    words: dict[str, tuple[str, str]],
    concurrency: int,
) -> tuple[int, int, list[str], list[str]]:
    sem = asyncio.Semaphore(concurrency)
    phrase_jobs: list[tuple[str, str, str, Path]] = []
    word_jobs: list[tuple[str, str, str, Path]] = []

    for voice_key, voice_name in VOICES.items():
        for phrase_id, _, spoken_ne in phrases:
            out_path = AUDIO_DIR / voice_key / f"{phrase_id}.mp3"
            if not (out_path.exists() and out_path.stat().st_size > 0):
                phrase_jobs.append((f"{voice_key}/{phrase_id}", voice_name, clean_spoken_devanagari(spoken_ne), out_path))

        for slug, (_, dev_word) in words.items():
            out_path = AUDIO_DIR / "words" / voice_key / f"{slug}.mp3"
            if not (out_path.exists() and out_path.stat().st_size > 0):
                word_jobs.append((f"{voice_key}/{slug}", voice_name, dev_word, out_path))

    # Do phrase jobs first so copy_matching_single_words can share them with words/
    generated = 0
    phrase_failures: list[str] = []
    word_failures: list[str] = []

    p_tasks = [asyncio.create_task(synthesize_one(sem, vn, txt, p)) for _, vn, txt, p in phrase_jobs]
    p_res = await asyncio.gather(*p_tasks, return_exceptions=True)
    for (label, _, _, _), res in zip(phrase_jobs, p_res):
        if isinstance(res, Exception):
            phrase_failures.append(f"{label}: {res}")
        elif res == "generated":
            generated += 1

    copied = copy_matching_single_words(phrases)

    # Refresh remaining word jobs after copying single words
    remaining_word_jobs = [j for j in word_jobs if not (j[3].exists() and j[3].stat().st_size > 0)]
    w_tasks = [asyncio.create_task(synthesize_one(sem, vn, txt, p)) for _, vn, txt, p in remaining_word_jobs]
    w_res = await asyncio.gather(*w_tasks, return_exceptions=True)
    for (label, _, _, _), res in zip(remaining_word_jobs, w_res):
        if isinstance(res, Exception):
            word_failures.append(f"{label}: {res}")
        elif res == "generated":
            generated += 1

    return generated, copied, phrase_failures, word_failures


async def main() -> int:
    phrases = extract_phrases()
    if not phrases:
        print("ERROR: No phrases found in src/data/phrases-*.ts", file=sys.stderr)
        return 1

    words = extract_words(phrases)
    print(f"Found {len(phrases)} phrases and {len(words)} unique words.")

    # Initial copy pass in case rerun after partial completion
    initial_copied = copy_matching_single_words(phrases)
    if initial_copied:
        print(f"Initial single-word copies: {initial_copied}")

    total_generated = 0
    total_copied = initial_copied
    phrase_failures: list[str] = []
    word_failures: list[str] = []

    for pass_num in range(1, MAX_PASSES + 1):
        concurrency = 2 if pass_num == 1 else 1
        gen, cop, pf, wf = await run_pass(phrases, words, concurrency)
        total_generated += gen
        total_copied += cop
        phrase_failures = pf
        word_failures = wf
        print(
            f"Pass {pass_num} (c={concurrency}): generated={gen}, copied={cop}, "
            f"phrase_fail={len(pf)}, word_fail={len(wf)}",
            flush=True,
        )
        if not pf and not wf:
            break
        await asyncio.sleep(2)

    total_bytes = sum(p.stat().st_size for p in AUDIO_DIR.rglob("*.mp3")) if AUDIO_DIR.exists() else 0
    total_mb = total_bytes / (1024 * 1024)
    print(f"Total generated: {total_generated} | Total copied: {total_copied} | Size: {total_mb:.2f} MB")

    if phrase_failures:
        print(f"Phrase failures ({len(phrase_failures)}):", file=sys.stderr)
        for line in phrase_failures[:20]:
            print(f"  - {line}", file=sys.stderr)
    if word_failures:
        print(f"Word failures ({len(word_failures)}):", file=sys.stderr)
        for line in word_failures[:20]:
            print(f"  - {line}", file=sys.stderr)

    return 1 if (phrase_failures or word_failures) else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
