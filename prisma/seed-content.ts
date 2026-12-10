/**
 * Default static pages. These are starting templates written for ACHİ TV's licensing model;
 * have them reviewed by qualified counsel for your jurisdiction before launch. Admins can edit
 * every page in Admin › Content › Pages.
 */
import { PAGES_RU } from "./seed-content-ru";

type L = { uz: string; tr: string; en: string; ru?: string };
export type PageSeed = { slug: string; title: L; body: L };

const BASE_PAGES: PageSeed[] = [
  {
    slug: "about",
    title: { uz: "ACHİ TV haqida", tr: "ACHİ TV hakkında", en: "About ACHİ TV" },
    body: {
      en: `ACHİ TV is a sports streaming platform for live football, UFC and MMA, tennis, basketball, volleyball, boxing, Formula 1 and more.

## What we do
We publish a curated schedule of sporting events and stream the events for which we hold distribution rights through licensed providers. You can follow the schedule on the web, in our Telegram Mini App and through the ACHİ TV Telegram bot.

## Licensed content only
Every stream on ACHİ TV is tied to a distribution-rights record. If no valid license exists for your region, the event is listed without a player.`,
      uz: `ACHİ TV — jonli futbol, UFC va MMA, tennis, basketbol, voleybol, boks, Formula 1 va boshqa sport turlari uchun striming platformasi.

## Biz nima qilamiz
Biz sport tadbirlari jadvalini eʼlon qilamiz va tarqatish huquqiga ega boʻlgan oʻyinlarni litsenziyalangan provayderlar orqali efirga uzatamiz. Jadvalni veb-saytda, Telegram Mini App’da va ACHİ TV Telegram botida kuzatishingiz mumkin.

## Faqat litsenziyalangan kontent
ACHİ TV’dagi har bir translyatsiya tarqatish huquqi yozuviga bogʻlangan. Hududingiz uchun amaldagi litsenziya boʻlmasa, oʻyin pleyersiz koʻrsatiladi.`,
      tr: `ACHİ TV; canlı futbol, UFC ve MMA, tenis, basketbol, voleybol, boks, Formula 1 ve daha fazlası için bir spor yayın platformudur.

## Ne yapıyoruz
Spor etkinliklerinin programını yayınlıyor ve dağıtım hakkına sahip olduğumuz etkinlikleri lisanslı sağlayıcılar aracılığıyla yayınlıyoruz. Programı web’de, Telegram Mini App’te ve ACHİ TV Telegram botunda takip edebilirsiniz.

## Yalnızca lisanslı içerik
ACHİ TV’deki her yayın bir dağıtım hakkı kaydına bağlıdır. Bölgeniz için geçerli bir lisans yoksa etkinlik oynatıcı olmadan listelenir.`,
    },
  },
  {
    slug: "contact",
    title: { uz: "Aloqa", tr: "İletişim", en: "Contact" },
    body: {
      en: `## Support
For account and playback questions, write to our support team using the contact address shown in the footer, or message the ACHİ TV Telegram bot.

## Rights holders
To report content you believe infringes your rights, use the content removal request form. We review every request.

## Partnerships
Licensed broadcasters and distributors interested in partnering with ACHİ TV can reach us at the same contact address.`,
      uz: `## Qoʻllab-quvvatlash
Hisob va ijro boʻyicha savollar uchun sahifa pastidagi aloqa manziliga yozing yoki ACHİ TV Telegram botiga xabar yuboring.

## Huquq egalari
Huquqlaringizni buzayotgan deb hisoblagan kontent haqida xabar berish uchun kontentni olib tashlash soʻrovi shaklidan foydalaning. Har bir soʻrov koʻrib chiqiladi.

## Hamkorlik
ACHİ TV bilan hamkorlik qilishni istagan litsenziyalangan translyatorlar va distribyutorlar shu manzil orqali bogʻlanishi mumkin.`,
      tr: `## Destek
Hesap ve oynatma ile ilgili sorularınız için alt bilgide gösterilen iletişim adresine yazın veya ACHİ TV Telegram botuna mesaj gönderin.

## Hak sahipleri
Haklarınızı ihlal ettiğini düşündüğünüz içeriği bildirmek için içerik kaldırma talep formunu kullanın. Her talep incelenir.

## İş ortaklıkları
ACHİ TV ile iş ortaklığı yapmak isteyen lisanslı yayıncılar ve dağıtıcılar aynı adresten bize ulaşabilir.`,
    },
  },
  {
    slug: "terms",
    title: { uz: "Foydalanish shartlari", tr: "Kullanım Koşulları", en: "Terms of Service" },
    body: {
      en: `These Terms govern your use of ACHİ TV (the website, the Telegram Mini App and the Telegram bot). By using the service you agree to them.

## 1. Accounts
You may create an account with an email address or by signing in with Telegram. You are responsible for activity on your account and must keep your credentials secure. We may suspend accounts that violate these Terms.

## 2. Content and availability
Streams are provided by licensed partners. Availability depends on the rights we hold, your location and technical conditions. Schedules may change; we do not guarantee that a particular event will be available.

## 3. Permitted use
The service is for personal, non-commercial viewing. You must not record, re-stream, redistribute or publicly perform any content, circumvent technical protection or geographic restrictions, or access the service through automated means.

## 4. Intellectual property
All broadcasts, trademarks and materials belong to their respective owners. Nothing in these Terms transfers any rights to you beyond personal viewing.

## 5. Disclaimer and liability
The service is provided "as is". To the extent permitted by law we are not liable for indirect or consequential losses, or for interruptions caused by third-party providers.

## 6. Changes
We may update these Terms. Material changes will be announced in the service. Continued use after the update means you accept the new Terms.`,
      uz: `Ushbu shartlar ACHİ TV’dan (veb-sayt, Telegram Mini App va Telegram bot) foydalanishni tartibga soladi. Xizmatdan foydalanish orqali siz ularga rozilik bildirasiz.

## 1. Hisoblar
Hisobni email orqali yoki Telegram bilan kirish orqali yaratishingiz mumkin. Hisobingizdagi harakatlar uchun siz javobgarsiz va kirish maʼlumotlarini xavfsiz saqlashingiz shart. Shartlarni buzgan hisoblar bloklanishi mumkin.

## 2. Kontent va mavjudlik
Translyatsiyalar litsenziyalangan hamkorlar tomonidan taqdim etiladi. Mavjudlik bizdagi huquqlarga, joylashuvingizga va texnik sharoitlarga bogʻliq. Jadval oʻzgarishi mumkin; muayyan oʻyin mavjud boʻlishini kafolatlamaymiz.

## 3. Ruxsat etilgan foydalanish
Xizmat shaxsiy, notijorat tomosha uchun moʻljallangan. Kontentni yozib olish, qayta translyatsiya qilish, tarqatish, texnik himoya yoki geografik cheklovlarni chetlab oʻtish va xizmatga avtomatlashtirilgan vositalar orqali kirish taqiqlanadi.

## 4. Intellektual mulk
Barcha translyatsiyalar, tovar belgilari va materiallar tegishli egalariga tegishli. Ushbu shartlar sizga shaxsiy tomoshadan tashqari hech qanday huquq bermaydi.

## 5. Javobgarlikni cheklash
Xizmat “boricha” taqdim etiladi. Qonun ruxsat bergan darajada biz bilvosita zararlar yoki uchinchi tomon provayderlari sabab boʻlgan uzilishlar uchun javobgar emasmiz.

## 6. Oʻzgarishlar
Biz ushbu shartlarni yangilashimiz mumkin. Muhim oʻzgarishlar xizmatda eʼlon qilinadi. Yangilanishdan keyin foydalanishni davom ettirish yangi shartlarni qabul qilganingizni bildiradi.`,
      tr: `Bu Koşullar ACHİ TV’nin (web sitesi, Telegram Mini App ve Telegram botu) kullanımını düzenler. Hizmeti kullanarak bunları kabul etmiş olursunuz.

## 1. Hesaplar
E-posta adresiyle veya Telegram ile giriş yaparak hesap oluşturabilirsiniz. Hesabınızdaki etkinlikten siz sorumlusunuz ve giriş bilgilerinizi güvende tutmalısınız. Bu Koşulları ihlal eden hesaplar askıya alınabilir.

## 2. İçerik ve erişilebilirlik
Yayınlar lisanslı ortaklar tarafından sağlanır. Erişilebilirlik sahip olduğumuz haklara, konumunuza ve teknik koşullara bağlıdır. Program değişebilir; belirli bir etkinliğin sunulacağını garanti etmeyiz.

## 3. İzin verilen kullanım
Hizmet kişisel ve ticari olmayan izleme içindir. İçeriği kaydetmek, yeniden yayınlamak, dağıtmak, teknik korumaları veya coğrafi kısıtlamaları aşmak ve hizmete otomatik yollarla erişmek yasaktır.

## 4. Fikri mülkiyet
Tüm yayınlar, markalar ve materyaller ilgili sahiplerine aittir. Bu Koşullar size kişisel izleme dışında herhangi bir hak devretmez.

## 5. Sorumluluk reddi
Hizmet “olduğu gibi” sunulur. Yasaların izin verdiği ölçüde dolaylı zararlardan veya üçüncü taraf sağlayıcıların neden olduğu kesintilerden sorumlu değiliz.

## 6. Değişiklikler
Bu Koşulları güncelleyebiliriz. Önemli değişiklikler hizmette duyurulur. Güncellemeden sonra kullanmaya devam etmeniz yeni Koşulları kabul ettiğiniz anlamına gelir.`,
    },
  },
  {
    slug: "privacy",
    title: { uz: "Maxfiylik siyosati", tr: "Gizlilik Politikası", en: "Privacy Policy" },
    body: {
      en: `This policy explains what personal data ACHİ TV processes and why.

## Data we collect
- Account data: name, email address (if you register with email), password hash, Telegram user ID, username and profile photo (if you sign in with Telegram).
- Preferences: language, time zone, favorite sports, teams, athletes and saved events, notification settings.
- Usage data: events you watch, playback errors, session information (browser user agent, IP address) and security logs.

## Why we use it
To provide the service, personalize the schedule, send the notifications you enabled, keep accounts secure, prevent abuse and enforce license territories.

## Telegram
When you use the Telegram bot or Mini App, Telegram shares your public profile with us. We verify this data cryptographically and never receive your phone number unless you send it.

## Retention
Sessions expire after 30 days. Notification history is kept for 180 days, playback error logs for 90 days, viewing history for up to 400 days. You can ask us to delete your account at any time.

## Your rights
You can access, correct and delete your data and withdraw consent for notifications in your profile. Contact us for any other request.

## Security
Passwords are hashed with Argon2id, connections are encrypted, and access to administrative tools is restricted and logged.`,
      uz: `Ushbu siyosat ACHİ TV qaysi shaxsiy maʼlumotlarni va nima uchun qayta ishlashini tushuntiradi.

## Biz yigʻadigan maʼlumotlar
- Hisob maʼlumotlari: ism, email (email orqali roʻyxatdan oʻtsangiz), parol xeshi, Telegram ID, foydalanuvchi nomi va profil rasmi (Telegram orqali kirsangiz).
- Sozlamalar: til, vaqt mintaqasi, sevimli sport turlari, jamoalar, sportchilar va saqlangan oʻyinlar, bildirishnoma sozlamalari.
- Foydalanish maʼlumotlari: tomosha qilgan oʻyinlaringiz, ijro xatolari, sessiya maʼlumotlari (brauzer, IP manzil) va xavfsizlik jurnallari.

## Nima uchun foydalanamiz
Xizmatni taqdim etish, jadvalni moslashtirish, siz yoqqan bildirishnomalarni yuborish, hisoblarni himoya qilish, suisteʼmolning oldini olish va litsenziya hududlariga rioya qilish uchun.

## Telegram
Telegram bot yoki Mini App’dan foydalanganingizda Telegram ochiq profilingizni biz bilan ulashadi. Biz bu maʼlumotlarni kriptografik tekshiramiz va telefon raqamingizni olmaymiz.

## Saqlash muddati
Sessiyalar 30 kundan keyin tugaydi. Bildirishnomalar 180 kun, ijro xatolari 90 kun, tomosha tarixi 400 kungacha saqlanadi. Istalgan vaqtda hisobingizni oʻchirishni soʻrashingiz mumkin.

## Huquqlaringiz
Profilingizda maʼlumotlaringizni koʻrish, tuzatish va oʻchirish hamda bildirishnomalardan voz kechish mumkin. Boshqa soʻrovlar uchun biz bilan bogʻlaning.

## Xavfsizlik
Parollar Argon2id bilan xeshlanadi, ulanishlar shifrlanadi, maʼmuriy vositalarga kirish cheklangan va jurnalga yoziladi.`,
      tr: `Bu politika ACHİ TV’nin hangi kişisel verileri neden işlediğini açıklar.

## Topladığımız veriler
- Hesap verileri: ad, e-posta adresi (e-postayla kaydolursanız), şifre özeti, Telegram kullanıcı kimliği, kullanıcı adı ve profil fotoğrafı (Telegram ile giriş yaparsanız).
- Tercihler: dil, saat dilimi, favori sporlar, takımlar, sporcular ve kaydedilen etkinlikler, bildirim ayarları.
- Kullanım verileri: izlediğiniz etkinlikler, oynatma hataları, oturum bilgileri (tarayıcı, IP adresi) ve güvenlik kayıtları.

## Neden kullanıyoruz
Hizmeti sunmak, programı kişiselleştirmek, açtığınız bildirimleri göndermek, hesapları korumak, kötüye kullanımı önlemek ve lisans bölgelerine uymak için.

## Telegram
Telegram botunu veya Mini App’i kullandığınızda Telegram herkese açık profilinizi bizimle paylaşır. Bu verileri kriptografik olarak doğrularız ve telefon numaranızı almayız.

## Saklama süresi
Oturumlar 30 gün sonra sona erer. Bildirim geçmişi 180 gün, oynatma hata kayıtları 90 gün, izleme geçmişi 400 güne kadar saklanır. Hesabınızın silinmesini istediğiniz zaman talep edebilirsiniz.

## Haklarınız
Profilinizden verilerinize erişebilir, düzeltebilir, silebilir ve bildirim iznini geri çekebilirsiniz. Diğer talepler için bizimle iletişime geçin.

## Güvenlik
Şifreler Argon2id ile özetlenir, bağlantılar şifrelenir, yönetim araçlarına erişim kısıtlanır ve kaydedilir.`,
    },
  },
  {
    slug: "copyright",
    title: { uz: "Mualliflik huquqi siyosati", tr: "Telif Hakkı Politikası", en: "Copyright Policy" },
    body: {
      en: `ACHİ TV respects the rights of sports leagues, broadcasters and other rights holders.

## Our licensing model
We stream only events for which ACHİ TV or its distribution partners hold the necessary rights. Each stream source is linked to a license record (licensor, contract reference, territories and validity period) and playback is blocked automatically outside it. We do not scrape, re-host or embed unauthorized streams, and we do not circumvent DRM or authentication.

## Reporting infringement
If you believe content available through ACHİ TV infringes your rights, submit a content removal request with: your contact details, the rights holder, the URL on ACHİ TV, a description of the work and a statement that you are authorized to act. We acknowledge requests promptly and disable access to infringing content while we investigate.

## Repeat infringers
Accounts that repeatedly infringe rights are terminated.`,
      uz: `ACHİ TV sport ligalari, translyatorlar va boshqa huquq egalarining huquqlarini hurmat qiladi.

## Litsenziyalash modelimiz
Biz faqat ACHİ TV yoki uning distribyutor hamkorlari zarur huquqlarga ega boʻlgan oʻyinlarni efirga uzatamiz. Har bir translyatsiya manbasi litsenziya yozuviga (litsenziar, shartnoma raqami, hududlar va amal qilish muddati) bogʻlangan va undan tashqarida ijro avtomatik bloklanadi. Biz ruxsatsiz translyatsiyalarni yigʻmaymiz, qayta joylamaymiz va joylashtirmaymiz, DRM yoki autentifikatsiyani chetlab oʻtmaymiz.

## Qoidabuzarlik haqida xabar berish
Agar ACHİ TV orqali mavjud kontent huquqlaringizni buzayotgan deb hisoblasangiz, kontentni olib tashlash soʻrovini yuboring: aloqa maʼlumotlaringiz, huquq egasi, ACHİ TV’dagi havola, asar tavsifi va vakolatingiz haqida bayonot. Biz soʻrovlarni tezda tasdiqlaymiz va tekshiruv davomida kontentga kirishni toʻxtatamiz.

## Takroriy qoidabuzarlar
Huquqlarni muntazam buzgan hisoblar yopiladi.`,
      tr: `ACHİ TV spor liglerinin, yayıncıların ve diğer hak sahiplerinin haklarına saygı duyar.

## Lisans modelimiz
Yalnızca ACHİ TV’nin veya dağıtım ortaklarının gerekli haklara sahip olduğu etkinlikleri yayınlarız. Her yayın kaynağı bir lisans kaydına (lisans veren, sözleşme referansı, bölgeler ve geçerlilik süresi) bağlıdır ve bunun dışında oynatma otomatik olarak engellenir. Yetkisiz yayınları toplamaz, yeniden barındırmaz veya gömmeyiz; DRM’yi veya kimlik doğrulamayı aşmayız.

## İhlal bildirimi
ACHİ TV üzerinden erişilebilen bir içeriğin haklarınızı ihlal ettiğini düşünüyorsanız şu bilgilerle içerik kaldırma talebi gönderin: iletişim bilgileriniz, hak sahibi, ACHİ TV’deki URL, eserin açıklaması ve yetkili olduğunuza dair beyan. Talepleri hızla yanıtlar ve inceleme süresince ihlal eden içeriğe erişimi kapatırız.

## Tekrarlayan ihlaller
Hakları tekrar tekrar ihlal eden hesaplar kapatılır.`,
    },
  },
  {
    slug: "providers",
    title: { uz: "Translyatsiya provayderlari", tr: "Yayın sağlayıcıları", en: "Stream providers" },
    body: {
      en: `ACHİ TV delivers live sports through licensed distribution partners. The provider of each stream is shown on the event page next to the player.

## How streams are authorized
Each provider source is registered by our team together with its license: the licensor, a contract reference, the territories covered and the validity period. Playback is only possible while a license is valid for your territory.

## Becoming a provider
Licensed broadcasters can deliver streams to ACHİ TV as HLS feeds, signed CDN URLs or through our secure proxy. Contact us through the contact page.`,
      uz: `ACHİ TV jonli sport translyatsiyalarini litsenziyalangan distribyutor hamkorlar orqali yetkazadi. Har bir translyatsiyaning provayderi oʻyin sahifasida pleyer yonida koʻrsatiladi.

## Translyatsiyalar qanday ruxsat etiladi
Har bir provayder manbasi jamoamiz tomonidan litsenziyasi bilan birga roʻyxatga olinadi: litsenziar, shartnoma raqami, qamrab olingan hududlar va amal qilish muddati. Ijro faqat hududingiz uchun amaldagi litsenziya mavjud boʻlganda mumkin.

## Provayder boʻlish
Litsenziyalangan translyatorlar ACHİ TV’ga HLS oqimlari, imzolangan CDN havolalari yoki xavfsiz proksi orqali translyatsiya yetkazishi mumkin. Aloqa sahifasi orqali biz bilan bogʻlaning.`,
      tr: `ACHİ TV canlı sporu lisanslı dağıtım ortakları aracılığıyla sunar. Her yayının sağlayıcısı etkinlik sayfasında oynatıcının yanında gösterilir.

## Yayınlar nasıl yetkilendirilir
Her sağlayıcı kaynağı ekibimiz tarafından lisansıyla birlikte kaydedilir: lisans veren, sözleşme referansı, kapsanan bölgeler ve geçerlilik süresi. Oynatma yalnızca bölgeniz için geçerli bir lisans olduğunda mümkündür.

## Sağlayıcı olun
Lisanslı yayıncılar ACHİ TV’ye HLS akışları, imzalı CDN URL’leri veya güvenli proxy üzerinden yayın sağlayabilir. İletişim sayfasından bize ulaşın.`,
    },
  },
];

export const PAGES: PageSeed[] = BASE_PAGES.map((p) => {
  const ru = PAGES_RU[p.slug];
  return ru ? { ...p, title: { ...p.title, ru: ru.title }, body: { ...p.body, ru: ru.body } } : p;
});
