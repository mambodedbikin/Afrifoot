export class StatisticSubmission {
  constructor(submission = {}) {
    this.submissionId = submission.submissionId || submission.id || null;
    this.submittedAt = submission.submittedAt || new Date().toISOString();
    this.appearances = submission.appearances;
    this.goals = submission.goals;
    this.assists = submission.assists;
    this.evidenceReference = submission.evidenceReference || submission.evidenceUrl || "";
    this.status = submission.status || "Pending";
    this.reviewComment = submission.reviewComment || "";
  }

  validate() {
    const requiredValues = [this.goals, this.assists];
    const validAppearances = this.appearances == null ||
      (Number.isInteger(this.appearances) && this.appearances >= 0);
    return Boolean(this.evidenceReference) &&
      validAppearances &&
      requiredValues.every(value => Number.isInteger(value) && value >= 0);
  }

  approve() {
    if (!this.validate() || this.status !== "Pending") return false;
    this.status = "Approved";
    return true;
  }

  reject(reason) {
    if (!reason || this.status !== "Pending") return false;
    this.status = "Rejected";
    this.reviewComment = reason;
    return true;
  }

  publish() {
    if (this.status !== "Approved") {
      throw new Error("Only approved submissions can be published.");
    }
    throw new Error("Publishing approved statistics is not implemented in this prototype.");
  }
}

export class DataReviewer {
  constructor(reviewerId, name) {
    this.reviewerId = reviewerId;
    this.name = name;
  }

  reviewSubmission(submission) {
    return submission instanceof StatisticSubmission && submission.validate();
  }
}

export class StatisticsReview {
  constructor(database) {
    this.database = database;
  }

  submit(submission) {
    const candidate = new StatisticSubmission({
      appearances: submission.appearances,
      goals: submission.goals,
      assists: submission.assists,
      evidenceReference: submission.evidenceUrl
    });
    if (!candidate.validate()) {
      throw new Error("Submission requires non-negative statistics and supporting evidence.");
    }
    return this.database.createSubmission(submission);
  }

  approve(submissionId) {
    const submission = this.database.submissions.find(item => item.submissionId === submissionId);
    if (submission) submission.status = "Approved";
    return submission || null;
  }

  reject(submissionId) {
    const submission = this.database.submissions.find(item => item.submissionId === submissionId);
    if (submission) submission.status = "Rejected";
    return submission || null;
  }
}
