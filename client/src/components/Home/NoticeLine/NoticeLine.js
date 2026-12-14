"use client"
import React, { useEffect, useState } from 'react'
import FetchNoticeLineData from '@/Helper/FetchNoticeLineData';

export default function NoticeLine() {

    const [NoticeLineData, setNoticeLineData] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            const res = await FetchNoticeLineData();
            if (res.success) {
                setNoticeLineData(res.data);
            }
        };
        fetchData();
    }, []);

    return (
        <div className="relative z-20 w-full p-3 shadow-md bg-white/95 backdrop-blur-md">

            {NoticeLineData &&
                <div className="w-full py-1">
                    <marquee>
                        {NoticeLineData.map((notice, index) => (
                            <a key={notice._id || index} href={notice.link || notice.Link || "#"} className="whitespace-nowrap text-xl font-bold font-serif text-gray-800 hover:text-gray-900 focus:text-gray-900 no-underline px-4 py-2">
                                {notice.title || notice.Title || notice.details} |
                            </a>
                        ))}
                    </marquee>
                    {/* {notices.map((notice, index) => (
                        <a key={index + notices.length} href={notice.link} className={styles.noticeLink}>
                        {notice.text}
                        </a>
                    ))} */}
                </div>
            }

        </div>
    )
}
