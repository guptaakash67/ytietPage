const FetchNoticeLineData = () => {
    return new Promise(async (resolve, reject) => {
        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_SERVERURL}/api/v1/notice`,
                { cache: "no-store" }
            );
            if (!response.ok) {
                throw new Error('Failed to fetch data');
            }
            const data = await response.json();
            if (Array.isArray(data.data) && data.data.length > 0) {
                resolve({
                    data: data.data,
                    success: true
                });
                return;
            }

            const fallbackResponse = await fetch('/data.json', { cache: "no-store" });
            if (!fallbackResponse.ok) {
                throw new Error('Failed to fetch fallback notice data');
            }
            const fallbackData = await fallbackResponse.json();
            resolve({
                data: fallbackData.NoticeLineData || [],
                success: true
            });
        } catch (error) {
            console.error('Error fetching data:', error);
            reject({
                message: error.message,
                success: false
            });
        }
    })
}

export default FetchNoticeLineData;