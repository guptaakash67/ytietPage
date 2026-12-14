"use client"
import React, { useState, useEffect } from 'react';
import AnimatedElement from '@/components/Common/Animation/AnimatedElement';
import FetchHighlightsData from '@/Helper/FetchHighlightsData';
import HighlightCard from './HighlightCard';
import ParagraphSkeletonLoader from '../Common/SkeletonLoader/ParagraphSkeletonLoader';

export default function HighlightsSection({ HorizontalScroll = true }) {

	const [HighlightsData, setHighlightsData] = useState(null);
	const [Loader, setLoader] = useState(false);

	const fetchData = async () => {
		setLoader(true);
		try {
			const res = await FetchHighlightsData();
			if (res.success) {
				setHighlightsData(res.data);
			}
		} catch (error) {
			console.error(error);
		}
		setLoader(false);
	};


	useEffect(() => {

		fetchData();
	}, []);

	return (
		<>
			<section className="text-gray-600 body-font mb-8 sm:mb-12 px-2 sm:px-4 lg:px-6">
				<AnimatedElement>
					<h1 className="mx-1 sm:mx-2 mb-4 text-2xl font-extrabold text-gray-900 dark:text-white sm:text-3xl lg:text-5xl">
						<span className="text-transparent bg-clip-text bg-gradient-to-r to-blue-700 from-blue-400">| HIGHLIGHTS</span> :
					</h1>
				</AnimatedElement>
				{Loader && <ParagraphSkeletonLoader />}
				<div className={`py-2 sm:py-4 mx-auto ${HorizontalScroll ? "overflow-x-auto" : "overflow-x-hidden"}`}>
					{HighlightsData &&
						<div className={`${HorizontalScroll ? "flex w-max" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"} gap-3 sm:gap-4`}>
							{HighlightsData.map((data, index) => (
								<div
									key={index}
									className={HorizontalScroll
										? "w-[calc(100vw-2.5rem)] max-w-96 flex-none px-1 py-2 sm:w-80 lg:w-96"
										: "w-full p-1 sm:p-2"}
								>
									<HighlightCard data={data} />
								</div>
							))}
						</div>
					}
				</div>
			</section>
		</>
	)
}
