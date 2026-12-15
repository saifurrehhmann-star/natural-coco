import { Phone, Mail, MessageCircle, Facebook, Instagram, Twitter, MapPin } from 'lucide-react';
import { BRAND, NAV_LINKS, DELIVERY_CITIES } from '@/data';
import { whatsappLink } from '@/utils/format';
import { trackContact } from '@/utils/analytics';

interface FooterProps {
  logo?: string;
  brandName?: string;
  brandAbout?: string;
  /** Contact details from the admin's Website Settings. */
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  /** Google Maps link: makes the address clickable. */
  addressMapUrl?: string;
  /** Social links from Website Settings; an empty link hides its icon. */
  facebookUrl?: string;
  instagramUrl?: string;
  twitterUrl?: string;
  onOpenPolicy?: (kind: 'privacy' | 'terms') => void;
  hasFloatingBar?: boolean;
}

export function Footer({ logo, brandName, brandAbout, phone, whatsapp, email, address, addressMapUrl, facebookUrl, instagramUrl, twitterUrl, onOpenPolicy, hasFloatingBar }: FooterProps = {}) {
  const contactPhone = phone || BRAND.phone;
  const contactWhatsapp = whatsapp || phone || BRAND.whatsapp;
  const contactEmail = email || BRAND.email;
  const socialLinks = [
    { Icon: Facebook, label: 'Facebook', href: facebookUrl },
    { Icon: Instagram, label: 'Instagram', href: instagramUrl },
    { Icon: Twitter, label: 'Twitter', href: twitterUrl },
  ].filter((link) => !!link.href?.trim());
  const openPolicy = (kind: 'privacy' | 'terms') => (e: React.MouseEvent) => {
    e.preventDefault();
    onOpenPolicy?.(kind);
  };
  return (
    <footer
      id="contact"
      className={`bg-palm-900 text-cream-100 ${hasFloatingBar ? 'pb-20 sm:pb-0' : ''}`}
    >
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid grid-cols-1 gap-8 text-center sm:gap-10 sm:grid-cols-2 sm:text-left lg:grid-cols-4">
          {/* brand */}
          <div className="lg:col-span-1">
            <div className="flex items-center justify-center gap-2.5 sm:justify-start">
              <img
                src={logo || BRAND.logo || '/logo.png'}
                alt="Natura Coco Logo"
                className="h-10 w-10 shrink-0 rounded-xl object-contain drop-shadow-sm bg-white/10 p-0.5"
              />
              <span className="font-display text-lg font-extrabold text-cream-50">
                {brandName || 'Natura Coco'}
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-cream-200/90 font-medium">{brandAbout || BRAND.about}</p>
            {socialLinks.length > 0 && <div className="mt-4 flex justify-center gap-2 sm:justify-start">
              {socialLinks.map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-palm-800 text-cream-200 transition hover:bg-palm-700 hover:text-white"
                >
                  <Icon size={18} />
                </a>
              ))}
            </div>}
          </div>

          {/* quick links */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-cream-300">
              Quick Links
            </h3>
            <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm sm:block sm:space-y-2.5">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="inline-block py-0.5 text-cream-200/80 transition hover:text-white">
                    {l.label}
                  </a>
                </li>
              ))}
              <li><a href="#privacy" onClick={openPolicy('privacy')} className="inline-block py-0.5 text-cream-200/80 transition hover:text-white">Privacy Policy</a></li>
              <li><a href="#terms" onClick={openPolicy('terms')} className="inline-block py-0.5 text-cream-200/80 transition hover:text-white">Terms of Service</a></li>
            </ul>
          </div>

          {/* contact */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-cream-300">
              Get in Touch
            </h3>
            <ul className="mt-3 space-y-3 text-sm">
              <li>
                <a href={`tel:${contactPhone.replace(/[^0-9+]/g, '')}`} onClick={() => trackContact('phone')} className="flex items-center justify-center gap-2 text-cream-200/80 transition hover:text-white sm:justify-start">
                  <Phone size={16} className="text-cream-300 shrink-0" /> <span>{contactPhone}</span>
                </a>
              </li>
              <li>
                <a href={whatsappLink(contactWhatsapp)} target="_blank" rel="noreferrer" onClick={() => trackContact('whatsapp')} className="flex items-center justify-center gap-2 text-cream-200/80 transition hover:text-white sm:justify-start">
                  <MessageCircle size={16} className="text-cream-300 shrink-0" /> <span>WhatsApp: {contactWhatsapp}</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${contactEmail}`} className="flex items-center justify-center gap-2 text-cream-200/80 transition hover:text-white break-all sm:justify-start">
                  <Mail size={16} className="text-cream-300 shrink-0" /> <span>{contactEmail}</span>
                </a>
              </li>
              <li>
                {/* Mobile: centered text with the pin just before the first word (a long
                    address wraps without leaving the pin at the edge). Wider screens: pin + text row. */}
                {addressMapUrl?.trim() ? (
                  <a href={addressMapUrl.trim()} target="_blank" rel="noreferrer" className="block text-center text-cream-200/80 transition hover:text-white sm:flex sm:items-center sm:gap-2 sm:text-left">
                    <MapPin size={16} className="mr-1.5 inline-block shrink-0 align-[-3px] text-cream-300 sm:mr-0" /><span>{address?.trim() || 'Karachi, Pakistan'}</span>
                  </a>
                ) : (
                  <span className="block text-center text-cream-200/80 sm:flex sm:items-center sm:gap-2 sm:text-left">
                    <MapPin size={16} className="mr-1.5 inline-block shrink-0 align-[-3px] text-cream-300 sm:mr-0" /><span>{address?.trim() || 'Karachi, Pakistan'}</span>
                  </span>
                )}
              </li>
            </ul>
          </div>

          {/* delivery cities */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-cream-300">
              We Deliver To
            </h3>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {DELIVERY_CITIES.map((c) => (
                <span
                  key={c.id}
                  className="chip bg-palm-800 text-[11px] text-cream-200/80"
                >
                  {c.name}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-cream-300/60">
              Fresh coconuts, juices & bottled drinks delivered across Karachi.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-palm-800 pt-6 text-center text-xs text-cream-300/60 sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} {brandName || 'Natura Coco'}. All rights reserved.</p>
          <p>Made with care in Pakistan · Fresh · Natural · No preservatives</p>
        </div>
      </div>
    </footer>
  );
}
