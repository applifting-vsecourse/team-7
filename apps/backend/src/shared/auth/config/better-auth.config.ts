import { openAPI } from "better-auth/plugins";
import { BetterAuthOptions } from "better-auth/types";

export const betterAuthCoreConfig: BetterAuthOptions = {
  emailAndPassword: {
    enabled: true,
  },
  user: {
    changeEmail: { enabled: true },
    deleteUser: { enabled: true },
    additionalFields: {
      consentedAt: { type: "date", required: false, input: false },
      consentVersion: { type: "string", required: false, input: false },
      role: {
        type: "string",
        required: true,
        defaultValue: "user",
        input: false,
      },
    },
  },
  plugins: [openAPI()],
};
