// הפס העליון והפס התחתון של העמודים ללקוחות: דף הנחיתה והעמוד האישי.
// הם בקובץ אחד, כדי ששני העמודים ייראו תמיד אותו דבר.
import { Icon } from './icons'

// הפרטים של הסטודיו. כשיהיה עמוד אינסטגרם, מדביקים את הקישור ב-INSTAGRAM והקישור יופיע לבד
export const PHONE = '054-734-3781'
export const CALL = 'tel:+972547343781'
export const WHATSAPP = 'https://wa.me/972547343781'
export const FACEBOOK = 'https://www.facebook.com/profile.php?id=100064388541614'
export const INSTAGRAM = ''

export function SiteHeader() {
  return (
    <header className="lp-top">
      <a className="lp-brand" href="/">
        <img src="/logo.jpg" alt="" width={801} height={536} />
        <span><strong>Twins Video</strong><small>צילום ווידאו</small></span>
      </a>
      <a className="lp-call" href={CALL}><Icon name="phone" /> התקשרו <span dir="ltr">{PHONE}</span></a>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <span>© Twins Video צילום אירועים · טלפון <a href={CALL} dir="ltr">{PHONE}</a></span>
      <span className="lp-social">
        <a href={WHATSAPP} target="_blank" rel="noopener">וואטסאפ</a>
        <a href={FACEBOOK} target="_blank" rel="noopener">פייסבוק</a>
        {INSTAGRAM && <a href={INSTAGRAM} target="_blank" rel="noopener">אינסטגרם</a>}
      </span>
    </footer>
  )
}
