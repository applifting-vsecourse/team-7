import type { EmailLanguage } from "./messages";
import { createInstance } from "i18next";

const cs = {
  subject: "Potvrzení platby za plán Plus",
  title: "Platba proběhla",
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
  card: "Karta",
  number: "Číslo platby",
  view: "Zobrazit platby",
  closing: "Hezký trénink",
  team: "Tým TrainLoop",
  footer:
    "Nejde o daňový doklad, jen o potvrzení platby. E-mail dostáváte, protože máte v TrainLoop plán Plus.",
};
const en: typeof cs = {
  subject: "Plus plan payment confirmation",
  title: "Payment successful",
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
