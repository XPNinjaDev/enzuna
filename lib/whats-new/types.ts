export type WhatsNewRelease = {
  id: string;
  version: string;
  date: string;
  title: string;
  summary: string;
  highlights: string[];
  minAppVersion?: string;
  maxAppVersion?: string;
  prominent?: boolean;
  feedbackTopic?: string;
};

export type WhatsNewFeedPayload = {
  releases: WhatsNewRelease[];
};

export type WhatsNewCache = {
  fetchedAt: number;
  releases: WhatsNewRelease[];
};
