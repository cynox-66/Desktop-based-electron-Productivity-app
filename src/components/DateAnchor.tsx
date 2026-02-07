import React from 'react';
import { format } from 'date-fns';

interface DateAnchorProps {
    date: Date;
}

export const DateAnchor: React.FC<DateAnchorProps> = ({ date }) => {
    return (
        <div className="flex flex-col items-center justify-center py-12 select-none relative z-20">
            <h1 className="text-7xl md:text-8xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-white/70 drop-shadow-2xl">
                {format(date, 'EEEE')}
            </h1>
            <div className="mt-4 px-6 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-md shadow-lg">
                <p className="text-sm font-medium tracking-[0.2em] text-white/80 uppercase">
                    {format(date, 'MMMM do, yyyy')}
                </p>
            </div>
        </div>
    );
};
