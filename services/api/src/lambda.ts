import { createPracticeLambdaHandler } from './bootstrap/practice-lambda';

type PracticeHandler = ReturnType<typeof createPracticeLambdaHandler>;

let practiceHandler: PracticeHandler | undefined;

/** AWS reuses this application across warm invocations; ordinary local startup stays in server.ts. */
export const handler: PracticeHandler = (event, context) => {
  if (!practiceHandler) practiceHandler = createPracticeLambdaHandler(process.env);

  return practiceHandler(event, context);
};
