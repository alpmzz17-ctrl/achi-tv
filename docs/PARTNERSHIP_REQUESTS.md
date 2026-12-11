# ACHİ TV — partnership and licensing requests

These are ready-to-send drafts for the three providers ACHİ TV wants to show inside its own player.
Nothing here has been sent. The owner sends them, from the owner's own address, after filling in the
`[…]` fields. Do not paste credentials or account data into these letters.

What ACHİ TV already does without any agreement (shipped in code):

- **Event → official platform links.** An event can link to the rights holder's own service: UFC Fight Pass Uzbekistan, UFC Fight Pass, Setanta Sports or ZO'R TV. UFC events link automatically.
  - Shown on the website, in the Telegram Mini App and in the bot.
  - Opened externally. ACHİ TV does not play these streams, and only the platform's own hosts are accepted.
- **Followed official channels.** The official YouTube channels of ZO'R TV, Setanta Sports Uzbekistan and Setanta Sports Georgia are followed. They appear as LIVE only when the channel itself is broadcasting with embedding enabled.

What an agreement unlocks (also already supported in code, waiting for a feed):

- Licensed playback inside ACHİ TV through one of these source types:
  - signed HLS (HMAC token or Mux / Cloudflare Stream signed JWT);
  - server-side proxied HLS;
  - the provider's own embeddable player on an allow-listed host.
- Per-source licence records: territory, validity dates and contract reference.
- Scheduled health checks, automatic failover to backup sources, and playback-error reporting.

The technical questions in each letter match these source types.

---

## 1. ZO'R TV — live channel distribution (Uzbek)

**To:** zortv.info@gmail.com · tel. +998 78 129-20-19 (the contacts listed on zortv.uz)
**Subject:** ACHİ TV platformasida ZO'R TV jonli efirini tarqatish bo'yicha hamkorlik taklifi

> Assalomu alaykum, hurmatli ZO'R TV jamoasi!
>
> Biz ACHİ TV — sport tadbirlari jadvali, natijalar va litsenziyalangan jonli efirlarni ko'rsatuvchi
> veb-sayt va Telegram Mini App (@ACHITVBOT) platformasini yuritamiz. Hozir platformamizda ZO'R TV'ning
> rasmiy YouTube kanali faqat kanal o'zi efirda bo'lganda, YouTube'ning o'z pleyeri orqali ko'rsatiladi.
>
> ZO'R TV jonli efirini ACHİ TV ichida qonuniy tarzda ko'rsatish uchun quyidagilarni so'raymiz:
>
> 1. Uchinchi tomon ilovalarida efiringizni ko'rsatishga ruxsat beriladimi va qaysi shartlarda (bepul /
>    pullik litsenziya, hudud — O'zbekiston yoki butun dunyo)?
> 2. Hamkorlar uchun rasmiy HLS oqim (m3u8), imzolangan (token) havola yoki o'zingizning embed pleyeringiz
>    bormi? Bo'lsa, DRM yoki token talablari qanday?
> 3. Sinov uchun test oqim berish imkoni bormi?
> 4. Logotip va kanal nomidan foydalanish, efir dasturi (EPG) bo'yicha talablaringiz.
> 5. Shartnoma imzolash uchun mas'ul shaxs va rekvizitlar.
>
> Efir faqat ZO'R TV ruxsat bergan hududda va muddatda, ZO'R TV logotipi va manbasi ko'rsatilgan holda,
> hech qanday o'zgartirishsiz uzatiladi. Har bir litsenziya bizning tizimda muddati va hududi bilan
> qayd etiladi; muddat tugashi bilan efir avtomatik to'xtaydi.
>
> Hurmat bilan,
> [Ism Familiya], ACHİ TV
> [telefon] · [e-mail] · https://web-production-9fa53484.up.railway.app

---

## 2. UFC Fight Pass Uzbekistan (ORTUS LLC) — reseller / voucher partnership (Russian + Uzbek)

**To:** ufcpromocodes@yandex.ru (the promo-code / partnership contact on fightpass.uz) — ORTUS LLC, TIN 312 084 847
**Subject:** Предложение о партнёрстве: продажа подписок UFC Fight Pass Uzbekistan через ACHİ TV (реселлер / ваучеры)

What this asks for:
- ACHİ TV sells UFC Fight Pass Uzbekistan activation codes, with ORTUS's written permission.
- The viewer activates the code in their own fightpass.uz account and watches there.
- ACHİ TV never restreams, shares accounts or hides where the video comes from.

> Здравствуйте!
>
> Мы — ACHİ TV, спортивная платформа для зрителей в Узбекистане: сайт, Telegram-бот @ACHITVBOT и Telegram
> Mini App с расписанием, результатами и напоминаниями о турнирах. На страницах турниров UFC у нас уже
> стоит кнопка «Смотреть на UFC Fight Pass Uzbekistan», которая ведёт на fightpass.uz.
> [Аудитория: число пользователей бота / посетителей в месяц.]
>
> Мы хотим стать официальным партнёром-реселлером UFC Fight Pass Uzbekistan и продавать подписки нашей
> аудитории. Предлагаемая схема:
>
> - ORTUS предоставляет нам коды активации (ваучеры / промокоды) на 1 месяц и на 12 месяцев по
>   партнёрской цене;
> - мы продаём их в боте и на сайте и принимаем оплату через Click / Payme на наше юридическое лицо;
> - покупатель активирует код в своём личном кабинете на fightpass.uz и смотрит трансляции на вашем
>   сервисе. В нашем профиле мы показываем только «подписка активна до …» и кнопку перехода на fightpass.uz.
>
> Просим сообщить:
>
> 1. **Партнёрская программа.** Есть ли у ORTUS реселлерская или ваучерная программа? Если нет — есть ли
>    реферальная программа с отслеживаемыми ссылками и комиссией?
> 2. **Цены.** Какова партнёрская (оптовая) цена кодов на 1 и 12 месяцев? Есть ли минимальная партия и
>    предоплата? Какие условия действуют после окончания текущей акции (9 900 / 69 000 сум)?
> 3. **Розничная цена.** Можем ли мы устанавливать свою цену, или есть рекомендованная или
>    максимальная розничная цена?
> 4. **Выдача кодов.** В каком виде вы передаёте коды: по API (код выдаётся в момент покупки) или
>    партиями (файл)? Каков срок действия неактивированного кода?
> 5. **Статус подписки.** Можно ли с согласия пользователя узнавать статус и срок подписки (API или
>    webhook), чтобы показывать его в профиле и напоминать о продлении?
> 6. **Расписание.** Есть ли фид расписания турниров с прямыми ссылками на события (deep links)?
> 7. **Бренд.** Какие правила использования названия и логотипа UFC Fight Pass Uzbekistan в наших
>    материалах?
> 8. **Документы и поддержка.** Как оформляются договор, счета, акты, отчётность и возвраты? Кто
>    отвечает на вопросы о воспроизведении: вы как сервис или мы как продавец?
> 9. **Контакт.** Кто ответственное лицо для заключения договора, и какие нужны реквизиты?
>
> Со своей стороны мы обязуемся:
> - не ретранслировать видео;
> - не передавать и не продавать доступ к чужим аккаунтам;
> - прямо указывать, что просмотр идёт на fightpass.uz;
> - соблюдать ваши правила бренда и цены, согласованные в договоре.
>
> Будем рады созвониться или встретиться в удобное для вас время.
>
> С уважением,
> [Имя Фамилия], [должность], [название юр. лица / ИП, ИНН]
> ACHİ TV · [телефон] · [e-mail] · https://web-production-9fa53484.up.railway.app

**Uzbek version (same content, can be sent instead):**

> Assalomu alaykum!
>
> Biz ACHİ TV — O'zbekistondagi tomoshabinlar uchun sport platformasimiz: veb-sayt, Telegram bot
> @ACHITVBOT va Telegram Mini App orqali turnirlar jadvali, natijalar va eslatmalarni taqdim etamiz.
> UFC turnirlari sahifalarida fightpass.uz'ga olib boruvchi «UFC Fight Pass Uzbekistan'da ko'rish»
> tugmasi allaqachon bor. [Auditoriya: bot foydalanuvchilari / oylik tashrif soni.]
>
> UFC Fight Pass Uzbekistan'ning rasmiy reseller-hamkori bo'lib, auditoriyamizga obuna sotmoqchimiz.
> Taklif etilayotgan tartib:
> - ORTUS bizga 1 oylik va 12 oylik aktivatsiya kodlarini (vaucher / promokod) hamkorlik narxida beradi;
> - biz ularni bot va saytda sotamiz, to'lovni Click / Payme orqali yuridik shaxsimizga qabul qilamiz;
> - xaridor kodni fightpass.uz'dagi o'z shaxsiy kabinetida faollashtiradi va efirni sizning xizmatingizda
>   ko'radi. Bizning profilda faqat «obuna … gacha faol» yozuvi va fightpass.uz'ga o'tish tugmasi turadi.
>
> Iltimos, quyidagilarni ma'lum qiling:
> 1. Reseller yoki vaucher dasturingiz bormi? Bo'lmasa, komissiyali referal havolalar dasturi bormi?
> 2. 1 va 12 oylik kodlarning hamkorlik (ulgurji) narxi qancha? Minimal partiya va oldindan to'lov
>    bormi? Hozirgi aksiya (9 900 / 69 000 so'm) tugagach qanday shartlar amal qiladi?
> 3. Chakana narxni o'zimiz belgilay olamizmi yoki tavsiya etilgan / maksimal narx bormi?
> 4. Kodlar qanday beriladi: API orqali (xarid paytida) yoki partiya bilan (fayl)? Faollashtirilmagan
>    kodning amal qilish muddati qancha?
> 5. Foydalanuvchi roziligi bilan obuna holati va muddatini (API yoki webhook) bilish mumkinmi?
> 6. Turnirlar jadvali va har bir tadbirga to'g'ridan-to'g'ri havolalar (deep link) bormi?
> 7. UFC Fight Pass Uzbekistan nomi va logotipidan foydalanish qoidalari qanday?
> 8. Shartnoma, hisob-faktura, dalolatnoma, hisobot va qaytarishlar qanday rasmiylashtiriladi? Ko'rish
>    bo'yicha murojaatlarga kim javob beradi?
> 9. Shartnoma uchun mas'ul shaxs kim va qanday rekvizitlar kerak?
>
> Biz o'z tomonimizdan quyidagi majburiyatlarni olamiz:
> - videoni qayta efirga uzatmaymiz;
> - boshqalarning hisoblarini bermaymiz va sotmaymiz;
> - ko'rish fightpass.uz'da bo'lishini ochiq ko'rsatamiz;
> - brend qoidalari va shartnomada kelishilgan narxlarga amal qilamiz.
>
> Hurmat bilan,
> [Ism Familiya], [lavozim], [yuridik shaxs / YaTT nomi, STIR]
> ACHİ TV · [telefon] · [e-mail]

Before sending:
- Fill in the audience figure and the legal entity. A reseller contract needs a registered company or sole proprietor, plus a Click / Payme merchant account.
- Send from the business address that will sign the contract.

---

## 3. UFC (global) — distribution / media rights (English)

**To:** UFC global media-rights / distribution team (TKO Group). No public partner address was found; use the
contact form on ufc.com or a TKO media-rights contact. ORTUS (letter 2) may hold the Uzbekistan rights
exclusively, so ask UFC who to talk to first.
**Subject:** Distribution inquiry — UFC Fight Pass on ACHİ TV (Uzbekistan / Central Asia)

> Hello,
>
> ACHİ TV is a sports platform (website and Telegram Mini App) serving viewers in Uzbekistan. We link
> UFC events to the official UFC Fight Pass service and would like to offer UFC content inside our own
> player under licence.
>
> Could you tell us:
> 1. Who holds UFC / UFC Fight Pass distribution rights for Uzbekistan (and Central Asia), and whether a
>    sub-licence or affiliate / OTT distribution agreement is available to ACHİ TV;
> 2. Whether UFC offers an authorised embed, SDK, partner API or event-schedule feed with deep links;
> 3. The technical delivery for licensed partners (DRM, signed HLS/DASH, SSO) and whether a partner test
>    account or test stream is available.
>
> We do not redistribute personal subscriptions or session links. Playback would follow the licensed
> territory and window exactly.
>
> Kind regards,
> [Name], ACHİ TV · [phone] · [e-mail]

---

## 4. Setanta Sports — OTT distribution (English)

**To:** support@setantasports.com, plus the B2B contacts listed on setantasports.com/advertise.
Operator: Eurasian Broadcasting Enterprise Ltd.
**Subject:** Distribution / affiliate inquiry — Setanta Sports on ACHİ TV (Uzbekistan)

> Hello,
>
> ACHİ TV (website + Telegram Mini App @ACHITVBOT) shows sports schedules and licensed live streams in
> Uzbekistan. Today we link matches to app.setantasports.com and show your official YouTube channels
> only through YouTube's own player. Your terms (2.8.1, 2.8.4) do not allow embedding or redistribution,
> so we are asking for permission instead:
>
> 1. Is there an affiliate / reseller programme for app.setantasports.com subscriptions in Uzbekistan?
> 2. Can ACHİ TV licence Setanta Sports linear channels or selected events for playback inside its own
>    player (territory: Uzbekistan)? What are the commercial terms?
> 3. Technical delivery for partners: DRM (Widevine / FairPlay), signed HLS/DASH, an authorised embed
>    player or SSO with Setanta accounts; is a test stream available?
> 4. Is there a schedule / EPG feed with deep links to individual events?
>
> Kind regards,
> [Name], ACHİ TV · [phone] · [e-mail]

---

## After a provider says yes

1. Add the source in **Admin → Streams**. Pick the kind that matches the delivery: HLS_SIGNED, MUX_SIGNED, CLOUDFLARE_SIGNED, HLS_PROXY or EMBED.
   - The URL and secret are stored encrypted.
   - An embed host must also be added to `EMBED_ALLOWED_HOSTS` in Railway.
2. Add the **licence**: licensor, contract reference, territories and validity dates. Without a valid licence the source never plays.
3. Run a health check on the source. Then open the admin preview and confirm that video actually plays.
4. Attach the source to the event (primary + backups), or to a 24/7 channel in **Admin → Channels** with rights `LICENSED`.
