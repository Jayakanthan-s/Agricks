const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixAvatars() {
    const users = await prisma.user.findMany({
        where: {
            avatar: { startsWith: '/uploads/' }
        }
    });

    for (const user of users) {
        await prisma.user.update({
            where: { id: user.id },
            data: { avatar: `http://localhost:5000${user.avatar}` }
        });
        console.log(`Updated user ${user.name}`);
    }
    console.log("Done fixing avatars.");
    process.exit(0);
}

fixAvatars().catch(console.error);
