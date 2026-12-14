import axios from "axios";

export const DeleteEvent = async (id) => {
  const fetchlink = process.env.NEXT_PUBLIC_SERVERURL;
  const { data } = await axios.post(
    `${fetchlink}/api/v1/event/delete/${id}`,
    {},
    { withCredentials: true }
  );
  return data;
};
