SUPPORTED_LANGUAGES = {
    "en", "hi", "te", "ta", "kn", "ml", "mr", "gu", "bn", "pa",
    "or", "as", "ur", "ne", "kok", "mai", "sd", "ks", "doi", "mni",
    "brx", "sat", "sa",
}

MESSAGES: dict[str, dict[str, str]] = {
    "en": {
        "disclaimer": "Advisory Notice: AI eligibility matches are informational only and do not guarantee government approval.",
        "official_confirmation_required": "Official confirmation required.",
        "assistant_missing": "Please confirm this information with the concerned government department.",
        "likely_eligible": "Likely Eligible",
        "more_info_required": "More Information Required",
        "not_eligible": "Not Eligible Based on Known Criteria",
    },
    "te": {
        "disclaimer": "గమనిక: AI అర్హత సరిపోలిక సమాచార ప్రయోజనం కోసం మాత్రమే; ఇది ప్రభుత్వ ఆమోదానికి హామీ ఇవ్వదు.",
        "official_confirmation_required": "అధికారిక నిర్ధారణ అవసరం.",
        "assistant_missing": "దయచేసి ఈ సమాచారాన్ని సంబంధిత ప్రభుత్వ శాఖతో నిర్ధారించండి.",
        "likely_eligible": "అర్హత ఉండే అవకాశం ఉంది",
        "more_info_required": "మరింత సమాచారం అవసరం",
        "not_eligible": "తెలిసిన నిబంధనల ప్రకారం అర్హత లేదు",
    },
    "hi": {
        "disclaimer": "सूचना: AI पात्रता मिलान केवल जानकारी के लिए है और सरकारी स्वीकृति की गारंटी नहीं देता है।",
        "official_confirmation_required": "आधिकारिक पुष्टि आवश्यक है।",
        "assistant_missing": "कृपया इस जानकारी की पुष्टि संबंधित सरकारी विभाग से करें।",
        "likely_eligible": "संभावित रूप से पात्र",
        "more_info_required": "अधिक जानकारी आवश्यक है",
        "not_eligible": "ज्ञात मानदंडों के आधार पर अपात्र",
    },
    "ta": {
        "disclaimer": "அறிவிப்பு: AI தகுதி பொருத்தம் தகவல் நோக்கத்திற்காக மட்டுமே; இது அரசு ஒப்புதலுக்கு உத்தரவாதம் அளிக்காது.",
        "official_confirmation_required": "அதிகாரப்பூர்வ உறுதிப்படுத்தல் தேவை.",
        "assistant_missing": "தயவுசெய்து இந்த தகவலை சம்பந்தப்பட்ட அரசு துறையிடம் உறுதிப்படுத்தவும்.",
        "likely_eligible": "தகுதியுள்ளவராக இருக்கலாம்",
        "more_info_required": "மேலும் தகவல் தேவை",
        "not_eligible": "அறியப்பட்ட விதிகளின்படி தகுதியில்லை",
    },
}


def t(lang: str, key: str) -> str:
    safe_lang = lang if lang in SUPPORTED_LANGUAGES else "en"
    lang_bundle = MESSAGES.get(safe_lang, MESSAGES["en"])
    return lang_bundle.get(key, MESSAGES["en"][key])
