require('dotenv').config();
const supabase = require('../config/supabase');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');
const logger = require('../utils/logger');

async function seed() {
    logger.info('🌱 Starting database seeding...');

    try {
        // 1. Clear existing data (optional, but good for a clean seed)
        // We'll just add new ones to avoid deleting user's own data if they have any

        const password = await bcrypt.hash('Password123!', 10);

        const users = [
            {
                id: randomUUID(),
                username: 'alice',
                email: 'alice@example.com',
                password,
                full_name: 'Alice Johnson',
                bio: 'Hello, I am Alice!'
            },
            {
                id: randomUUID(),
                username: 'bob',
                email: 'bob@example.com',
                password,
                full_name: 'Bob Smith',
                bio: 'Bob here, ready to chat.'
            },
            {
                id: randomUUID(),
                username: 'charlie',
                email: 'charlie@example.com',
                password,
                full_name: 'Charlie Brown',
                bio: 'Good grief!'
            }
        ];

        logger.info('Inserting users...');
        const { data: insertedUsers, error: userError } = await supabase
            .from('users')
            .upsert(users, { onConflict: 'email' })
            .select();

        if (userError) throw userError;
        logger.info(`Inserted ${insertedUsers.length} users`);

        const alice = insertedUsers.find(u => u.username === 'alice');
        const bob = insertedUsers.find(u => u.username === 'bob');
        const charlie = insertedUsers.find(u => u.username === 'charlie');

        // 2. Create a Group
        logger.info('Creating a group...');
        // Check if General Chat exists first
        const { data: existingGroup } = await supabase
            .from('groups')
            .select('id')
            .eq('name', 'General Chat')
            .maybeSingle();

        let groupId;
        if (existingGroup) {
            groupId = existingGroup.id;
            logger.info('General Chat already exists');
        } else {
            const { data: newGroup, error: groupError } = await supabase
                .from('groups')
                .insert([{
                    id: randomUUID(),
                    name: 'General Chat',
                    description: 'A place for everyone to talk.',
                    created_by: alice.id
                }])
                .select()
                .single();

            if (groupError) throw groupError;
            groupId = newGroup.id;
            logger.info(`Created group: ${newGroup.name}`);
        }

        // 3. Add members to group
        logger.info('Adding members to group...');
        const memberIds = [alice.id, bob.id, charlie.id];
        for (const uId of memberIds) {
            const { error: mError } = await supabase
                .from('group_members')
                .upsert({ group_id: groupId, user_id: uId }, { onConflict: 'group_id,user_id' });

            if (mError) logger.warn(`Note: Error adding member ${uId}: ${mError.message}`);
        }
        logger.info('Group members check complete');

        // 4. Insert some messages
        logger.info('Inserting sample messages...');
        const messages = [
            { content: 'Hi Bob, how are you?', sender_id: alice.id, receiver_id: bob.id },
            { content: 'I am doing great, Alice! Thanks for asking.', sender_id: bob.id, receiver_id: alice.id },
            { content: 'Hey everyone! Welcome to the General Chat.', sender_id: alice.id, group_id: groupId },
            { content: 'Thanks Alice! Excited to be here.', sender_id: charlie.id, group_id: groupId }
        ];

        const { error: msgError } = await supabase.from('messages').insert(messages);
        if (msgError) logger.warn(`Note: Error inserting messages: ${msgError.message}`);
        else logger.info('Inserted sample messages');

        logger.info('Seeding completed successfully!');
        process.exit(0);
    } catch (error) {
        logger.error('❌ Seeding failed:');
        console.error(error);
        process.exit(1);
    }
}

seed();
