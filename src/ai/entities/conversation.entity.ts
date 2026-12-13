import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChatMessage } from './message.entity';

@Entity('ai_conversations')
export class Conversation {
  @PrimaryColumn('uuid')
  id: string;

  /**
   * Id of the last Gemini interaction. Gemini keeps the dialogue context
   * server-side, so passing it back continues the same conversation.
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  lastInteractionId: string | null;

  @OneToMany(() => ChatMessage, (message) => message.conversation)
  messages: ChatMessage[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
