import { t } from '../../../shared/i18n';

export type InfoKey = 'privacy' | 'terms' | 'sizing' | 'artwork' | 'shipping' | 'camera';

/** Help and policy texts. Each line is translated when shown (NFR-14). */
export const INFO: Record<InfoKey, { title: string; lines: string[]; list?: boolean; note?: string }> = {
  privacy: {
    title: 'Privacy Policy',
    lines: [
      'FitForMe processes personal data under Vietnam’s Personal Data Protection Law No. 91/2025/QH15. We only collect your name, email and delivery address to create your account and fulfil your orders.',
      'You give explicit consent before any account data is collected and before the camera turns on. FitForMe never stores card details — all payment information is entered on the external payment gateway.',
    ],
    note: 'This is an interface demo: data is stored only in your browser (localStorage) and is never sent to a server.',
  },
  terms: {
    title: 'Terms & Conditions',
    lines: [
      'Garment information, prices and terms of sale are shown in full before you order, in line with E-commerce Law No. 122/2025/QH15.',
      'Every order requires an account with a verified email. Orders are confirmed once the payment gateway reports a successful payment. Unpaid orders are cancelled automatically after 30 minutes.',
      'The 3D preview and camera try-on are for illustration only; FitForMe does not guarantee real-world fit.',
    ],
  },
  sizing: {
    title: 'Sizes & garment specifications',
    lines: [
      'Each garment comes in sizes from XS to XXL depending on the style. Stock is shown for each size–colour combination on the garment details page.',
      'FitForMe does not take body measurements or recommend sizes. Please check each style’s size chart before ordering.',
    ],
  },
  artwork: {
    title: 'Print & patch guidelines',
    list: true,
    lines: [
      'Text up to 200 characters, minimum text size 6 pt.',
      'Uploaded images: PNG or JPG only, up to 10 MB.',
      'Every element must stay inside the dashed print area; anything dragged outside returns to its last valid position.',
      'Patches are chosen from the FitForMe patch library.',
    ],
  },
  shipping: {
    title: 'Delivery & production',
    lines: [
      'Once payment is confirmed, an order moves through these statuses: Confirmed → In production → Shipped → Delivered.',
      'Delivery details are entered on the payment gateway. Orders still in Confirmed status (not yet printed) can be cancelled and refunded by the store.',
    ],
  },
  camera: {
    title: 'Camera try-on privacy',
    lines: [
      'The camera only turns on after you agree. Video is processed on your device and is never recorded, stored or uploaded.',
      'The camera turns off within 1 second of leaving try-on. Try-on is a preview only — actual fit may differ.',
    ],
  },
};

export function InfoBody({ k }: { k: InfoKey }) {
  const info = INFO[k];
  return (
    <>
      {info.list ? (
        <ul className="list-disc space-y-2 pl-5">
          {info.lines.map((l) => (
            <li key={l}>{t(l)}</li>
          ))}
        </ul>
      ) : (
        info.lines.map((l) => <p key={l}>{t(l)}</p>)
      )}
      {info.note && <p className="text-secondary">{t(info.note)}</p>}
    </>
  );
}
