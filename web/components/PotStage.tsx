import Image from "next/image";

/** The pot with coins dropping in. The coins sit between the pot and a copy of its front wall. */
export function PotStage() {
  return (
    <div className="stage" role="img" aria-label="Copper coins dropping into a blue enamel pot with a small smiling face">
      <Image className="layer back" src="/art/pot.png" alt="" width={960} height={760} priority />
      <Image className="drop" src="/art/coin-a.png" alt="" width={320} height={320} priority />
      <Image className="drop" src="/art/coin-b.png" alt="" width={320} height={320} priority />
      <Image className="drop" src="/art/coin-c.png" alt="" width={320} height={320} priority />
      <Image className="layer front" src="/art/pot-front.png" alt="" width={960} height={760} priority />
      <Image className="lid" src="/art/lid.png" alt="" width={720} height={400} priority />
    </div>
  );
}
