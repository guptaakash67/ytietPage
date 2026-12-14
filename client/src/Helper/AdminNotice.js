import axios from "axios";

const serverUrl = () => process.env.NEXT_PUBLIC_SERVERURL;

export const FetchNotices = async () => {
  const { data } = await axios.get(`${serverUrl()}/api/v1/notice`);
  return data;
};

export const FetchNoticeById = async (id) => {
  const { data } = await axios.get(`${serverUrl()}/api/v1/notice/${id}`);
  return data;
};

export const CreateNotice = async (title, details) => {
  const { data } = await axios.post(
    `${serverUrl()}/api/v1/notice`,
    { title, details },
    { withCredentials: true }
  );
  return data;
};

export const UpdateNotice = async (id, title, details) => {
  const { data } = await axios.post(
    `${serverUrl()}/api/v1/notice/edit/${id}`,
    { title, details },
    { withCredentials: true }
  );
  return data;
};

export const DeleteNotice = async (id) => {
  const { data } = await axios.post(
    `${serverUrl()}/api/v1/notice/delete/${id}`,
    {},
    { withCredentials: true }
  );
  return data;
};
