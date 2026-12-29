import {
  channels,
  consent,
  landing,
  form,
  type Brief,
  type Copy,
  type Row,
} from "./domain";
interface Generator {
  generateRecommendations(b: Brief): Row[];
  generateChannelCopy(b: Brief, name: string, alternate: boolean): Copy;
  generateLandingPage(b: Brief, alternate: boolean): Copy;
  generateRegistrationForm(b: Brief, alternate: boolean): Copy;
}
export class TemplateGenerator implements Generator {
  generateRecommendations(b: Brief) {
    const professional =
      b.program === "Online MBA" || /professional|working/i.test(b.audience);
    const weights = professional ? [20, 40, 30, 10] : [35, 15, 40, 10];
    const segments = [
      "Interest groups",
      "Professionals",
      "Active searchers",
      "Program page visitors",
      "Campus followers",
      "Opted-in prospects",
    ];
    const tactics = [
      "Build awareness through short student stories",
      "Reach people by industry and experience",
      "Capture searches for program details",
      "Invite interested visitors back to register",
      "Encourage alumni to share the invitation",
      "Follow up with a personal invitation",
    ];
    return channels.map((channel, i) => ({
      channel,
      cost: [26, 58, 34, 18, 12, 8][i],
      budget: Math.floor((b.budget * (weights[i] ?? 0)) / 100),
      selected: true,
      audience: segments[i] + " · " + b.audience,
      reason:
        tactics[i] + " for the " + b.program + " " + b.type.toLowerCase() + ".",
    }));
  }
  generateChannelCopy(b: Brief, name: string, alt: boolean): Copy {
    const CTA = alt ? "Save my seat" : "Register now";
    const Headline = (alt ? "Explore " : "Discover ") + b.program;
    const detail =
      b.type +
      " on " +
      b.date +
      ". " +
      (alt
        ? "Meet our team and ask questions."
        : "Explore courses and admissions.");
    switch (name) {
      case channels[0]:
        return {
          Headline,
          "Primary text": "Curious about campus life? " + detail,
          CTA,
        };
      case channels[1]:
        return {
          Headline,
          "Primary text":
            "See how the curriculum fits your professional plans. " + detail,
          CTA,
        };
      case channels[2]:
        return {
          Headline: Headline.length <= 30 ? Headline : b.program,
          Description: detail,
          CTA,
        };
      case channels[3]:
        return {
          Headline,
          Description: "Still considering your options? " + detail,
          CTA,
        };
      case channels[4]:
        return {
          Headline,
          Caption: "Bring a friend to " + b.title + "! " + detail,
          CTA,
        };
      default:
        return {
          Subject: Headline,
          Body:
            "You are invited to " +
            b.title +
            " at Connected University. " +
            detail +
            " Join us at " +
            b.time +
            " " +
            b.zone +
            ".",
          CTA,
        };
    }
  }
  generateLandingPage(b: Brief, alt: boolean) {
    return {
      Headline: b.title,
      Program:
        "Explore " +
        b.program +
        " at Connected University with a session designed for " +
        b.audience +
        ".",
      Details: [b.type, b.date, b.time, b.zone].join(" · "),
      Benefits: alt
        ? "Discuss prerequisites and map your next steps."
        : "Compare course options and ask our team about application deadlines.",
      CTA: alt ? "Join us" : "Reserve a place",
    };
  }
  generateRegistrationForm(b: Brief, alt: boolean) {
    return {
      Heading: "Register for " + b.title,
      "Optional question": alt
        ? "What would you like to ask?"
        : "When do you plan to enroll?",
      Consent: consent,
      CTA: "Register",
    };
  }
}
export const generator: Generator = new TemplateGenerator();
export function generate(
  b: Brief,
  name: string,
  revision = 0,
  generator: Generator = new TemplateGenerator(),
) {
  const alt = revision % 2 === 1;
  return name === landing
    ? generator.generateLandingPage(b, alt)
    : name === form
      ? generator.generateRegistrationForm(b, alt)
      : generator.generateChannelCopy(b, name, alt);
}
