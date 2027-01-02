import * as React from "react";
import { Font, Head } from "react-email";

export const EmailHead = (): React.JSX.Element => (
  <Head>
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <Font
      fontFamily="Inter"
      fallbackFontFamily="Arial"
      webFont={{
        url: "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.3.0/files/inter-latin-400-normal.woff2",
        format: "woff2",
      }}
      fontWeight={400}
      fontStyle="normal"
    />
    <style>{`
          @font-face {
            font-family: 'Inter';
            font-style: normal;
            font-weight: 400;
            src: url('https://cdn.jsdelivr.net/npm/@fontsource/inter@5.3.0/files/inter-latin-ext-400-normal.woff2') format('woff2');
            unicode-range: U+0100-024F, U+1E00-1EFF;
          }
          @font-face {
            font-family: 'Lily Script One';
            font-style: normal;
            font-weight: 400;
            src: url('https://cdn.jsdelivr.net/npm/@fontsource/lily-script-one@5.3.0/files/lily-script-one-latin-400-normal.woff2') format('woff2');
          }
          @media only screen and (max-width: 600px) {
            .receipt { padding: 32px 16px !important; }
            .receipt-content > tbody > tr > td { padding: 24px !important; }
            .email-content > tbody > tr > td { padding: 32px 24px !important; }
            .email-button { box-sizing: border-box !important; text-align: center !important; width: 100% !important; }
          }
        `}</style>
  </Head>
);
