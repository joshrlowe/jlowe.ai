import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { awsCredentialsProvider } from "@vercel/oidc-aws-credentials-provider";
import { getEmailConfig } from "@/lib/config";
import { sendEmail } from "./resend";

const inbox = "joshlowe.cs@gmail.com";
const subject = "New message from jlowe.ai";

export function contactDeliveryEnabled() {
  if (process.env.DISABLE_CONTACT_DELIVERY === "1") return false;
  const hosted =
    process.env.VERCEL === "1" &&
    (process.env.VERCEL_ENV === "preview" || process.env.VERCEL_ENV === "production");
  return hosted || process.env.ENABLE_LOCAL_CONTACT_DELIVERY === "true";
}

export async function sendContactMessage(name: string, email: string, message: string) {
  if (!contactDeliveryEnabled()) return false;
  const text = name + " <" + email + ">\n\n" + message;
  const roleArn = process.env.CONTACT_AWS_ROLE_ARN;
  if (!roleArn && getEmailConfig()) {
    return sendEmail({ to: inbox, replyTo: email, subject, text });
  }
  // Local development can use the AWS SDK profile. Hosted functions require
  // the separate send-only role, never the role used by the chat service.
  if (!roleArn && process.env.VERCEL) return false;
  try {
    const client = new SESv2Client({
      region: "us-east-1",
      maxAttempts: 1,
      ...(roleArn ? { credentials: awsCredentialsProvider({ roleArn }) } : {}),
    });
    const result = await client.send(
      new SendEmailCommand({
        FromEmailAddress: "Josh Lowe Portfolio <contact@jlowe.ai>",
        Destination: { ToAddresses: [inbox] },
        ReplyToAddresses: [email],
        Content: {
          Simple: {
            Subject: { Data: subject, Charset: "UTF-8" },
            Body: { Text: { Data: text, Charset: "UTF-8" } },
          },
        },
      })
    );
    return Boolean(result.MessageId);
  } catch (error) {
    console.warn("[contact] SES delivery failed", error instanceof Error ? error.name : "Unknown");
    return false;
  }
}
