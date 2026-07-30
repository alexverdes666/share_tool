import JoinSession from '@/components/JoinSession';

export default function RoomPage({ params }: { params: { roomId: string } }) {
  return <JoinSession roomId={params.roomId} />;
}
