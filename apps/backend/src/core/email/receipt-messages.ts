import type { EmailLanguage } from "./messages";
import { createInstance } from "i18next";

const cs = {
  subject: "Potvrzení platby za plán Plus",
  title: "Platba proběhla",
  failed: "Platba za plán Plus neprošla",
  failure:
    "platbu za plán Plus se nám nepodařilo strhnout z vaší karty. Nejčastěji je to kvůli kartě, které skončila platnost, nebo kvůli limitu na kartě.",
  instructions:
    "Pro zachování plánu Plus zaplaťte předplatné do {{deadline}}. Jinak se plán přepne na Zdarma.",
  reminder: "Plán Plus vám za 2 dny skončí",
  unpaid:
    "předplatné Plus za {{period}} pořád není zaplacené. Když ho uhradíte do {{deadline}}, nic se nezmění. Jinak se plán přepne na Zdarma a psi nad limit se uzamknou. Žádná data se nesmažou.",
  ended: "Plán Plus skončil",
  downgraded:
    "předplatné za {{period}} se nepodařilo uhradit, a tak jsme vás {{deadline}} přepnuli na plán Zdarma. O nic jste nepřišli: psi, plány i výsledky zůstaly uložené. Uzamčené psy odemknete, jakmile Plus obnovíte.",
  due: "Uhradit do",
  free: "Zdarma",
  active: "Aktivní psi",
  usage: "{{dogs}} z {{limit}}",
  locked: "Uzamčení psi",
  pay: "Zaplatit",
  restore: "Obnovit Plus",
  plusFooter: "E-mail dostáváte, protože máte v TrainLoopu plán Plus.",
  endedFooter: "E-mail dostáváte, protože jste v TrainLoopu měli plán Plus.",
  greeting: "Dobrý den,",
  message:
    "děkujeme, platba za plán Plus proběhla v pořádku. Plán Plus máte zaplacený do {{date}}.",
  plan: "Tarif",
  monthly: "Plus měsíčně",
  yearly: "Plus ročně",
  period: "Období",
  amount: "Částka",
  price: "{{amount}} Kč",
  paid: "Zaplaceno",
  method: "Způsob platby",
  bank: "Bankovní převod",
  apple: "Apple Pay",
  google: "Google Pay",
  card: "Karta",
  number: "Číslo platby",
  view: "Zobrazit platby",
  closing: "Hezký trénink",
  team: "Tým TrainLoop",
  footer:
    "Nejde o daňový doklad, jen o potvrzení platby. E-mail dostáváte, protože máte v TrainLoopu plán Plus.",
};
const en: typeof cs = {
  subject: "Plus plan payment confirmation",
  title: "Payment successful",
  failed: "Your Plus payment failed",
  failure:
    "We couldn’t charge your card for Plus. This usually happens when a card has expired or reached its spending limit.",
  instructions:
    "To keep Plus, pay by {{deadline}}. Otherwise your plan will switch to Free.",
  reminder: "Your Plus plan ends in 2 days",
  unpaid:
    "Your Plus subscription for {{period}} is still unpaid. Pay by {{deadline}} to keep Plus. Otherwise your plan will switch to Free and dogs above the limit will be locked. No data will be deleted.",
  ended: "Your Plus plan has ended",
  downgraded:
    "We couldn’t collect your payment for {{period}}, so we switched you to Free on {{deadline}}. Your dogs, plans and results are still saved. Renew Plus to unlock your dogs.",
  due: "Pay by",
  free: "Free",
  active: "Active dogs",
  usage: "{{dogs}} of {{limit}}",
  locked: "Locked dogs",
  pay: "Pay",
  restore: "Renew Plus",
  plusFooter: "You received this email because you have a TrainLoop Plus plan.",
  endedFooter:
    "You received this email because you previously had a TrainLoop Plus plan.",
  greeting: "Hello,",
  message:
    "Thank you for your payment. Your Plus plan is paid through {{date}}.",
  plan: "Plan",
  monthly: "Plus monthly",
  yearly: "Plus yearly",
  period: "Period",
  amount: "Amount",
  price: "CZK {{amount}}",
  paid: "Paid on",
  method: "Payment method",
  bank: "Bank transfer",
  apple: "Apple Pay",
  google: "Google Pay",
  card: "Card",
  number: "Payment number",
  view: "View payments",
  closing: "Happy training",
  team: "The TrainLoop team",
  footer:
    "This payment confirmation is not a tax invoice. You received this email because you have a TrainLoop Plus plan.",
};

const receipts = createInstance();
void receipts.init({
  lng: "cs",
  fallbackLng: "cs",
  initAsync: false,
  interpolation: { escapeValue: false },
  resources: { cs: { translation: cs }, en: { translation: en } },
});

export const receiptText = (language: EmailLanguage) =>
  receipts.getFixedT(language);
