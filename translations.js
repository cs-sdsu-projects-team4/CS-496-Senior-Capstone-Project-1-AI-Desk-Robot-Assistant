/* Interface translations; conversational AI responses are not translated here. */
(() => {
  'use strict';
  const ka = {
    'YOUR DESK COMPANION':'შენი მაგიდის ასისტენტი', 'Your desk assistant.':'შენი მაგიდის ასისტენტი.',
    'YOUR ASSISTANT':'შენი ასისტენტი', 'Settings & setup':'პარამეტრები და გამართვა', '← Back to chat':'← ჩატში დაბრუნება',
    'To get started, select an AI mode and check':'დასაწყებად აირჩიე AI-ის რეჟიმი და მონიშნე', 'Use project keys stored on this computer':'ამ კომპიუტერში შენახული პროექტის გასაღებების გამოყენება', ', or enable a custom key. For local mode, install and start Ollama first.':', ან დაამატე პირადი გასაღები. ლოკალური რეჟიმისთვის ჯერ დააყენე და გაუშვი Ollama.',
    '1. Choose an AI mode':'1. აირჩიე AI-ის რეჟიმი', 'Choose an AI mode':'აირჩიე AI-ის რეჟიმი',
    'Automatic: OpenRouter, Gemini, then local':'ავტომატური: OpenRouter, Gemini, შემდეგ ლოკალური', 'Gemini first (cloud)':'ჯერ Gemini (ონლაინ)', 'OpenRouter first (cloud)':'ჯერ OpenRouter (ონლაინ)', 'Local model only (Ollama)':'მხოლოდ ლოკალური მოდელი (Ollama)',
    'Automatic tries available cloud providers, then the local model. Cloud-only modes may fall back to the other cloud provider. Local-only mode never sends the question to a cloud AI provider.':'ავტომატური რეჟიმი ჯერ ონლაინ სერვისებს ცდის, შემდეგ კი ლოკალურ მოდელს. ონლაინ რეჟიმებს შეუძლიათ ერთმანეთის ჩანაცვლება. ლოკალური რეჟიმი კითხვას ონლაინ AI სერვისს არ უგზავნის.',
    'Let the local model search the web when available':'ლოკალურმა მოდელმა შეძლოს ინტერნეტში ძიება', 'This sends the current question to a web search service when the local model is used. Search may be blocked or unavailable; turn it off for offline-only questions.':'ლოკალური მოდელის გამოყენებისას მიმდინარე კითხვა საძიებო სერვისს ეგზავნება. ძიება შეიძლება დაიბლოკოს ან მიუწვდომელი იყოს; სრულად ოფლაინ მუშაობისთვის გამორთე.',
    'Appearance':'გარეგნობა', 'System theme':'სისტემის თემა', 'Light mode':'ნათელი თემა', 'Dark mode':'მუქი თემა', 'Language':'ენა',
    '2. Use project keys stored on this computer':'2. ამ კომპიუტერში შენახული პროექტის გასაღებების გამოყენება', 'For a cloud mode, check this box or enable a custom key below. The local server reads the private key file. Custom keys take precedence. Local mode does not need a key.':'ონლაინ რეჟიმისთვის მონიშნე ეს ველი ან ქვემოთ შეიყვანე პირადი გასაღები. ლოკალური სერვერი კითხულობს დაცულ ფაილს. პირად გასაღებს უპირატესობა ენიჭება. ლოკალურ რეჟიმს გასაღები არ სჭირდება.',
    'Require “Talo” before each spoken request':'ყოველი ხმოვანი თხოვნის წინ მოითხოვე „Talo“', 'Go to sleep':'დაიძინე', 'Start name listening':'სახელზე მოსმენის დაწყება', 'Stop name listening':'სახელზე მოსმენის შეწყვეტა',
    'Name listening is off. You can still use the Speak button.':'სახელზე მოსმენა გამორთულია. შეგიძლია გამოიყენო ღილაკი „ილაპარაკე“.', 'When this is checked, continuing to chat starts conversation mode and requests microphone access. The microphone stays on until you stop it. Anyone can activate Talo.':'თუ მონიშნულია, ჩატში გადასვლისას საუბრის რეჟიმი ჩაირთვება და მიკროფონზე წვდომას მოითხოვს. მიკროფონი ჩართული დარჩება, სანამ არ გამორთავ. Talo-ს გააქტიურება ნებისმიერს შეუძლია.',
    'Gemini API key (optional)':'Gemini-ის API გასაღები (არასავალდებულო)', 'OpenRouter API key (optional)':'OpenRouter-ის API გასაღები (არასავალდებულო)', 'Enable AI':'AI-ის ჩართვა', 'Disconnect':'გამორთვა', 'Enable OpenRouter':'OpenRouter-ის ჩართვა', 'Disconnect OpenRouter':'OpenRouter-ის გამორთვა', 'Get a key':'გასაღების მიღება',
    "The key stays in this tab's memory until you disconnect or close it. Your messages are sent to Google when AI is enabled.":'გასაღები ამ ჩანართის მეხსიერებაში რჩება მის გამორთვამდე ან ჩანართის დახურვამდე. AI-ის ჩართვისას შენი შეტყობინებები Google-ს ეგზავნება.',
    'AI conversation is off. Basic commands still work.':'AI საუბარი გამორთულია. ძირითადი ბრძანებები კვლავ მუშაობს.', 'OpenRouter is off.':'OpenRouter გამორთულია.',
    "When OpenRouter is used, your question and recent AI conversation go to OpenRouter and its selected provider. The key stays in this tab's memory. It uses only":'OpenRouter-ის გამოყენებისას შენი კითხვა და ბოლო საუბარი ეგზავნება OpenRouter-სა და მის მიერ არჩეულ პროვაიდერს. გასაღები ამ ჩანართის მეხსიერებაში რჩება. გამოიყენება მხოლოდ', ', which has usage limits.':', რომელსაც გამოყენების ლიმიტები აქვს.',
    'Faster replies (send to both AI services at once)':'სწრაფი პასუხები (ორივე AI სერვისთან ერთდროულად გაგზავნა)', 'When both keys are enabled, faster replies sends each AI question and recent conversation to both Google and OpenRouter and uses the first answer. Both providers may count the request against your limits, even if their answer is not used.':'როდესაც ორივე გასაღები ჩართულია, სწრაფი რეჟიმი კითხვას და ბოლო საუბარს Google-სა და OpenRouter-ს ერთდროულად უგზავნის და პირველ პასუხს იყენებს. ორივე მოთხოვნა შეიძლება ლიმიტში ჩაითვალოს.',
    'Save AI conversations and use them as context':'AI საუბრების შენახვა და კონტექსტად გამოყენება', 'Successful AI exchanges are saved in a private local file on this computer. Recent context stays in this browser; relevant older excerpts may be sent to the selected AI provider. Turning this off stops new archiving and retrieval but keeps the existing archive.':'წარმატებული AI საუბრები ამ კომპიუტერში, პირად ლოკალურ ფაილში ინახება. ბოლო კონტექსტი ბრაუზერში რჩება; ძველი შესაბამისი ამონარიდები შეიძლება არჩეულ AI სერვისს გაეგზავნოს. გამორთვა აჩერებს ახალი საუბრების შენახვასა და მოძიებას, მაგრამ არსებულ არქივს ინარჩუნებს.',
    'Assistant profile (optional; included in AI requests)':'ასისტენტის პროფილი (არასავალდებულო; ეგზავნება AI-ს)', 'Save profile':'პროფილის შენახვა', 'Clear browser context and profile':'ბრაუზერის კონტექსტისა და პროფილის გასუფთავება', 'Clearing browser context does not delete the local conversation archive.':'ბრაუზერის კონტექსტის გასუფთავება ლოკალურ საუბრის არქივს არ შლის.',
    'Continue to chat':'ჩატში გადასვლა', 'Talk to your assistant':'ესაუბრე ასისტენტს', '⚙  Open settings':'⚙  პარამეტრები', 'Settings':'პარამეტრები', 'Ready':'მზადაა',
    'Your message':'შენი შეტყობინება', 'Send':'გაგზავნა', '🎙 Speak':'🎙 ილაპარაკე', '■ Finish speaking':'■ საუბრის დასრულება',
    'Start conversation mode':'საუბრის რეჟიმის დაწყება', 'Stop conversation mode':'საუბრის რეჟიმის შეწყვეტა', 'Conversation mode is off.':'საუბრის რეჟიმი გამორთულია.',
    'Speak replies':'პასუხების გახმოვანება', 'Voice:':'ხმა:', 'Volume:':'ხმის სიმაღლე:', 'Test voice':'ხმის შემოწმება', 'Stop speaking':'ხმის შეწყვეტა', 'New conversation':'ახალი საუბარი',
    'Talo local voice':'Talo-ს ლოკალური ხმა', 'Amy (local, US English)':'ემი (ლოკალური, ამერიკული ინგლისური)', 'Alan (local, UK English)':'ალანი (ლოკალური, ბრიტანული ინგლისური)',
    'Tap Speak, say your message, then tap Finish speaking. Speech is transcribed on this computer.':'დააჭირე „ილაპარაკე“, თქვი სათქმელი და შემდეგ დააჭირე „საუბრის დასრულება“. მეტყველება ამ კომპიუტერზე იშიფრება.',
    'Robot control and Webots integration will come later.':'რობოტის მართვა და Webots-თან დაკავშირება მოგვიანებით დაემატება.',
    'Get an OpenRouter key':'OpenRouter-ის გასაღების მიღება', '⚙  Open settings':'⚙ პარამეტრები', '⚙  Open settings':'⚙ პარამეტრები',
    'Setup needed: select an AI mode and enable a key or local model in':'საჭიროა გამართვა: აირჩიე AI რეჟიმი და ჩართე გასაღები ან ლოკალური მოდელი განყოფილებაში',
    'AI enabled. Ask a question to test the connection.':'AI ჩართულია. დასაკავშირებლად დასვი კითხვა.', 'AI mode changed; the next request uses the selected mode.':'AI-ის რეჟიმი შეიცვალა; მომდევნო მოთხოვნა არჩეულ რეჟიმს გამოიყენებს.',
    'Assistant profile saved in this browser.':'ასისტენტის პროფილი ამ ბრაუზერში შეინახა.', 'Browser context and profile cleared. The local archive remains.':'ბრაუზერის კონტექსტი და პროფილი გასუფთავდა. ლოკალური არქივი დარჩა.',
    'Gemini is off. Basic commands still work.':'Gemini გამორთულია. ძირითადი ბრძანებები კვლავ მუშაობს.', 'OpenRouter backup is off.':'OpenRouter გამორთულია.', 'OpenRouter free is enabled. Use “Try first” to choose the preferred service.':'OpenRouter free ჩართულია. სასურველი სერვისი აირჩიე AI-ის რეჟიმში.',
    'Paste your Gemini API key first.':'ჯერ ჩასვი Gemini-ის API გასაღები.', 'Paste your OpenRouter API key first.':'ჯერ ჩასვი OpenRouter-ის API გასაღები.', 'Could not load saved reminders':'შენახული შეხსენებები ვერ ჩაიტვირთა', 'Could not save reminders':'შეხსენებების შენახვა ვერ მოხერხდა',
    'Could not delete browser memory.':'ბრაუზერის მეხსიერების წაშლა ვერ მოხერხდა.', 'Could not save memory in this browser.':'ამ ბრაუზერში მეხსიერების შენახვა ვერ მოხერხდა.', 'Could not update browser memory.':'ბრაუზერის მეხსიერების განახლება ვერ მოხერხდა.', 'Saved memory could not be loaded.':'შენახული მეხსიერება ვერ ჩაიტვირთა.', 'Could not save profile; it will only last this session.':'პროფილის შენახვა ვერ მოხერხდა; ის მხოლოდ ამ სესიაში დარჩება.',
    'Open the assistant using Start Assistant.bat to enable AI.':'AI-ის ჩასართავად ასისტენტი გაუშვი Start Assistant.bat-ით.', 'Listening — click Finish speaking when done.':'გისმენ — დასრულებისას დააჭირე „საუბრის დასრულება“.', 'Interrupted — listening locally.':'პასუხი შეწყდა — გისმენ ლოკალურად.', 'No speech recognized; listening again.':'მეტყველება ვერ ამოვიცანი; ისევ გისმენ.', 'Waiting for “Talo”.':'ველოდები „Talo“-ს.', 'Talo is thinking…':'ტალო ფიქრობს…',
    'Hi, I’m Talo. What would you like to talk about?':'გამარჯობა, მე ტალო ვარ. რაზე გინდა ვისაუბროთ?',
    'Starting microphone…':'მიკროფონი ირთვება…', 'Transcribing locally…':'მეტყველების ლოკალურად გაშიფვრა…', 'Waiting for “Talo” — microphone is on.':'ველოდები „Talo“-ს — მიკროფონი ჩართულია.', 'Listening locally — microphone is on.':'ლოკალური მოსმენა — მიკროფონი ჩართულია.', 'Talo heard its name. Listening for your request.':'ტალომ თავისი სახელი გაიგო. გისმენ.', 'Talo is responding; microphone paused.':'ტალო პასუხობს; მიკროფონი შეჩერებულია.',
    'Conversation ended. Start conversation mode when you want to talk again.':'საუბარი დასრულდა. როცა საუბარი მოგინდება, ისევ ჩართე საუბრის რეჟიმი.'
  };
  const originals = new WeakMap();
  const lastApplied = new WeakMap();
  const attrOriginals = new WeakMap();
  let lang = 'en';
  function applyNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentElement?.closest('script,style,#messages')) return;
      const text = node.nodeValue; const trimmed = text.trim();
      if (!trimmed) return;
      let original = originals.get(node);
      if (!original || (text !== original && text !== lastApplied.get(node))) { original = text; originals.set(node, text); }
      const clean = original.trim();
      let translated = lang === 'ka' ? ka[clean] : null;
      if (lang === 'ka' && !translated && clean.startsWith('Selected mode: ')) translated = clean.replace('Selected mode: ', 'არჩეული რეჟიმი: ').replace('. The reply status shows which provider actually answered.', '. პასუხის სტატუსში ჩანს, რომელმა სერვისმა უპასუხა.');
      const next = translated ? original.replace(original.trim(), translated) : original;
      lastApplied.set(node, next);
      if (node.nodeValue !== next) node.nodeValue = next;
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.hasAttribute('placeholder')) {
        const values = {'Paste your key here':'ჩასვი გასაღები', 'Paste your OpenRouter key':'ჩასვი OpenRouter-ის გასაღები', 'For example: You are a friendly tabletop robot assistant.':'მაგალითად: შენ მეგობრული მაგიდის ასისტენტი ხარ.', 'Try: remind me to stretch in 5 minutes':'დაუსვი ტალოს კითხვა'};
        let original = attrOriginals.get(node); if (!original) { original = node.getAttribute('placeholder'); attrOriginals.set(node, original); }
        node.setAttribute('placeholder', lang === 'ka' ? (values[original] || original) : original);
      }
      if (node.closest('script,style,#messages')) return;
      for (const child of node.childNodes) applyNode(child);
    }
  }
  window.taloSetLanguage = value => { lang = value === 'ka' ? 'ka' : 'en'; document.documentElement.lang = lang; applyNode(document.body); };
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('language-select');
    try { select.value = localStorage.getItem('talo-language-v1') === 'ka' ? 'ka' : 'en'; } catch (_) {}
    select.addEventListener('change', () => { try { localStorage.setItem('talo-language-v1', select.value); } catch (_) {} window.taloSetLanguage(select.value); });
    window.taloSetLanguage(select.value);
    new MutationObserver(records => { for (const record of records) { if (record.type === 'characterData') applyNode(record.target); else for (const node of record.addedNodes) applyNode(node); } }).observe(document.body, {childList:true, subtree:true, characterData:true});
  });
})();
