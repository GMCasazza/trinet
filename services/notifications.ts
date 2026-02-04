// @ts-nocheck
import { callApi } from "#lib/fetch.ts";

export const slackNotification = async (textBody) => {
  
  try {
    await callApi(process.env.SLACK_URI, '', 'POST', textBody);
  } catch (err) {
    console.error(err);
    throw new Error(err);
  }
};

export const teamsNotification = async (textBody) => {
  try {
    await callApi(process.env.TEAMS_URI, '', 'POST', textBody);
  } catch (err) {
    console.error(err);
    throw new Error(err);
  }
};

export const jiraNotification = async (UserName, LeaveDate) => {
  try {
    await callApi(process.env.JIRA_URI, '', 'POST', {
      UserName, LeaveDate
    });
  } catch (err) {
    console.error(err);
    throw new Error(err);
  }
};