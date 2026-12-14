import axios from "axios";

export const AdminVerifyOtp = (email, otp) => {
    return new Promise(async (resolve, reject) => {
        try {
            const fetchlink = process.env.NEXT_PUBLIC_SERVERURL;
            const { data } = await axios.post(
                fetchlink + "/api/v1/admin/login/verify",
                { email, otp },
                { withCredentials: true }
            );
            resolve(data);
        } catch (error) {
            reject(error?.response?.data);
        }
    });
};
