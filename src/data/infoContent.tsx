import type { ReactNode } from 'react';

export type InfoKey = 'privacy' | 'terms' | 'sizing' | 'artwork' | 'shipping' | 'camera';

export const INFO: Record<InfoKey, { title: string; body: ReactNode }> = {
  privacy: {
    title: 'Privacy Policy',
    body: (
      <>
        <p>FitForMe processes personal data under Vietnam’s Personal Data Protection Law No. 91/2025/QH15. We only collect your name, email and delivery address to create your account and fulfil your orders.</p>
        <p>You give explicit consent before any account data is collected and before the camera turns on. FitForMe never stores card details — all payment information is entered on the external payment gateway.</p>
        <p className="text-secondary">This is an interface demo: data is stored only in your browser (localStorage) and is never sent to a server.</p>
      </>
    ),
  },
  terms: {
    title: 'Terms & Conditions',
    body: (
      <>
        <p>Product information, prices and terms of sale are shown in full before you order, in line with E-commerce Law No. 122/2025/QH15.</p>
        <p>Every order requires an account with a verified email. Orders are confirmed once the payment gateway reports a successful payment. Unpaid orders are cancelled automatically after 30 minutes.</p>
        <p>The 3D preview and camera try-on are for illustration only; FitForMe does not guarantee real-world fit.</p>
      </>
    ),
  },
  sizing: {
    title: 'Sizes & product specifications',
    body: (
      <>
        <p>Each product comes in sizes from XS to XXL depending on the style. Stock is shown for each size–colour combination on the product details page.</p>
        <p>FitForMe does not take body measurements or recommend sizes. Please check each style’s size chart before ordering.</p>
      </>
    ),
  },
  artwork: {
    title: 'Print & patch guidelines',
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Text up to 200 characters, minimum font size 6 pt.</li>
        <li>Uploaded images: PNG or JPG only, up to 10 MB.</li>
        <li>Every element must stay inside the dashed print area; anything dragged outside returns to its last valid position.</li>
        <li>Patches are chosen from the FitForMe patch library.</li>
      </ul>
    ),
  },
  shipping: {
    title: 'Delivery & production',
    body: (
      <>
        <p>Once payment is confirmed, an order moves through these statuses: Confirmed → In production → Shipped → Delivered.</p>
        <p>Delivery details are entered on the payment gateway. Orders still in Confirmed status (not yet printed) can be cancelled and refunded by the store.</p>
      </>
    ),
  },
  camera: {
    title: 'Camera try-on privacy',
    body: (
      <>
        <p>The camera only turns on after you agree. Video is processed on your device and is never recorded, stored or uploaded.</p>
        <p>The camera turns off within 1 second of leaving try-on. Try-on is a preview only — actual size may differ.</p>
      </>
    ),
  },
};
