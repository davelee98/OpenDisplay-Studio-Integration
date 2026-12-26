import { folderOf, pathOf } from "./installed-packages";
import type { NamedSentence } from "./named-sentence";
import type { PackageQuestion, Successor } from "./package-work";
import { strings } from "./strings";
import type { PackageReplaced, PackageReview } from "./types";

/** What a question about a package says. Without `confirm` there is nothing to agree to. */
export interface QuestionText {
  heading: NamedSentence;
  note?: string;
  confirm?: string;
}

const texts = () => strings.settings.widgets.packages;

const textOfChange = (
  id: string,
  { change, version, isCheckout }: PackageReplaced
): QuestionText => {
  const text = texts();
  if (change === "identical") {
    return { heading: text.identicalTitle, note: text.identicalNote };
  }
  if (isCheckout) {
    return {
      heading: text.checkoutTitle,
      note: text.checkoutNote(pathOf(folderOf(id))),
    };
  }
  if (change === "newer") {
    return { heading: text.updateTitle, confirm: text.update };
  }
  if (change === "older") {
    return {
      heading: text.olderTitle,
      note: text.olderNote(version ?? text.unknownVersion),
      confirm: text.installOlder,
    };
  }
  return {
    heading: text.replaceTitle,
    note: change === "same" ? text.sameNote : text.unknownNote,
    confirm: text.replace,
  };
};

export const reviewText = ({ id, replaces }: PackageReview): QuestionText => {
  const { installTitle, install } = texts();
  if (replaces) return textOfChange(id, replaces);
  return { heading: installTitle, confirm: install };
};

/** What is said instead of the question while it is being done. */
export const workingText = (question: PackageQuestion): NamedSentence => {
  const { installing, removing } = texts();
  return "review" in question ? installing : removing;
};

/** An integration that brings the same widget keeps the package from being added again. */
const inUseNote = (successor: Successor | undefined): string => {
  const { inUseBody, inUseTakenOver, inUseBlocked } = texts();
  if (!successor) return inUseBody;
  const { integration, takesOver } = successor;
  return takesOver ? inUseTakenOver(integration) : inUseBlocked(integration);
};

export const questionText = (question: PackageQuestion): QuestionText => {
  const text = texts();
  switch (question.kind) {
    case "install":
      return reviewText(question.review);
    case "breaks":
      return {
        heading: text.breaksTitle,
        note: question.review.replaces
          ? text.breaksBody
          : text.breaksWithNewBody,
        confirm: text.installAnyway,
      };
    case "remove":
      return {
        heading: text.removeTitle,
        note: text.removeBody,
        confirm: text.remove,
      };
    case "in-use":
      return {
        heading: text.inUseTitle,
        note: inUseNote(question.successor),
        confirm: text.removeAnyway,
      };
  }
};

/** Who made it until now, if the file names somebody else. */
export const authorBefore = ({
  author,
  replaces,
}: PackageReview): string | undefined => {
  if (!replaces || replaces.author === author) return undefined;
  // Of an unreadable package nobody knows whether it named somebody.
  if (!replaces.author && replaces.change === "unknown") return undefined;
  return replaces.author;
};
